import { Code, ConnectError } from '@connectrpc/connect';
import { uploadNameKey } from '#lib/upload-conflict.js';
import type { BulkEntryResult, Entry } from '#lib/gen/unisourcecfl/catalog/v1/catalog_pb.js';

type Item = { entryId: string; expectedRevision: number };
export type Send = (request: { requestId: string; items: Item[] }) => Promise<{ results: BulkEntryResult[] }>;
/** `error` is the first reason for a failure. */
export type Outcome = { done: Entry[]; failed: Entry[]; error?: unknown };

/** The most entries the API takes in one request. */
const BATCH = 100;

const RESULT_CODES: Record<string, Code> = {
	REVISION_CONFLICT: Code.Aborted,
	NOT_FOUND: Code.NotFound,
	ALREADY_EXISTS: Code.AlreadyExists,
	TRASH_EXPIRED: Code.FailedPrecondition
};
const LOST_CONNECTION = new Set([Code.Unknown, Code.Unavailable, Code.DeadlineExceeded]);

export function lostConnection(error: unknown): boolean {
	return !(error instanceof ConnectError) || LOST_CONNECTION.has(error.code);
}

/** The server looked at the entry and refused it, so asking in another way can help. */
export function isRefusal(error: unknown): boolean {
	return error instanceof ConnectError && Object.values(RESULT_CODES).includes(error.code);
}

/** The list on screen no longer matches the server, or it is not known whether it does. */
export function isOutdated(error: unknown): boolean {
	return (
		lostConnection(error) ||
		(error instanceof ConnectError && (error.code === Code.Aborted || error.code === Code.NotFound))
	);
}

/** Repeating is safe, because the server recognises the request by its id. */
export async function sendTwice<T>(send: () => Promise<T>): Promise<T> {
	try {
		return await send();
	} catch (error) {
		if (!lostConnection(error)) throw error;
		return send();
	}
}

export function idsOf(entries: Entry[]): ReadonlySet<string> {
	return new Set(entries.map((entry) => entry.id));
}

/** Names the server treats as taken by these entries. */
export function takenNames(entries: Entry[]): ReadonlySet<string> {
	return new Set(entries.map((entry) => uploadNameKey(entry.name)));
}

/** Sends changes with the right revision, one at a time for each entry. */
export class Sender {
	/** The newest revision of entries changed here; a row can still hold an older one. */
	#revisions = new Map<string, number>();
	#busy = new Map<string, Promise<unknown>>();

	revisionOf(entry: Entry): number {
		return Math.max(entry.revision, this.#revisions.get(entry.id) ?? 0);
	}

	remember({ id, revision }: { id: string; revision: number }): void {
		this.#revisions.set(id, revision);
	}

	/** Starts when earlier changes to the same entries have ended. */
	async inTurn<T>(entries: Entry[], work: () => Promise<T>): Promise<T> {
		const turn = Promise.allSettled(entries.map((entry) => this.#busy.get(entry.id))).then(work);
		for (const { id } of entries) this.#busy.set(id, turn);
		try {
			return await turn;
		} finally {
			for (const { id } of entries) if (this.#busy.get(id) === turn) this.#busy.delete(id);
		}
	}

	async send(entries: Entry[], send: Send): Promise<Outcome> {
		const outcome: Outcome = { done: [], failed: [] };
		for (let start = 0; start < entries.length; start += BATCH) {
			const batch = entries.slice(start, start + BATCH);
			const request = {
				requestId: crypto.randomUUID(),
				items: batch.map((entry) => ({ entryId: entry.id, expectedRevision: this.revisionOf(entry) }))
			};
			try {
				const { results } = await sendTwice(() => send(request));
				const byId = new Map(results.map((result) => [result.entryId, result]));
				for (const [index, entry] of batch.entries()) {
					const result = byId.get(entry.id);
					if (result?.success) {
						outcome.done.push(entry);
						// Moving, trashing and restoring each raise the revision by one.
						this.remember({ id: entry.id, revision: request.items[index].expectedRevision + 1 });
					} else {
						outcome.failed.push(entry);
						const code = result?.error ?? '';
						outcome.error ??= new ConnectError(code, RESULT_CODES[code] ?? Code.Internal);
					}
				}
			} catch (error) {
				outcome.failed.push(...batch);
				outcome.error ??= error;
			}
		}
		return outcome;
	}
}
