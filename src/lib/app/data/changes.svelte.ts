import { create } from '@bufbuild/protobuf';
import type { InfiniteData, QueryClient } from '@tanstack/svelte-query';
import { createContext } from 'svelte';
import { SvelteMap } from 'svelte/reactivity';
import { catalog, trash } from '#lib/api.js';
import {
	BulkMoveEntriesRequestSchema,
	BulkRestoreEntriesRequestSchema,
	BulkTrashEntriesRequestSchema,
	CreateFolderRequestSchema,
	RenameEntryRequestSchema,
	type Entry,
	type ListEntriesResponse,
	type SearchEntriesResponse
} from '#lib/gen/unisourcecfl/catalog/v1/catalog_pb.js';
import { storageErrorMessage } from '#lib/storage-error.js';
import type { Account } from '../auth/session.svelte.js';
import type { Toasts } from '../ui/toast.svelte.js';
import { idsOf, isOutdated, Sender, sendTwice, type Outcome, type Send } from './batches.js';
import { keys } from './keys.js';

export type Target = { spaceId: string; folderId: string; label: string };
type ListPage = ListEntriesResponse | SearchEntriesResponse;

/**
 * Changes to files. A change shows at once as a layer over the loaded lists and the layer goes away with the
 * answer, so a refused change never takes back another one.
 */
export class Changes {
	#client: QueryClient;
	#account: Account;
	#toasts: Toasts;
	#layers = new SvelteMap<symbol, { ids: ReadonlySet<string>; name?: string }>();
	#sender = new Sender();

	constructor(client: QueryClient, account: Account, toasts: Toasts) {
		this.#client = client;
		this.#account = account;
		this.#toasts = toasts;
	}

	/** The loaded entries the way they look with the changes under way. */
	apply(entries: Entry[]): Entry[] {
		let result = entries;
		for (const { ids, name } of this.#layers.values())
			result =
				name === undefined
					? result.filter((entry) => !ids.has(entry.id))
					: result.map((entry) => (ids.has(entry.id) ? { ...entry, name } : entry));
		return result;
	}

	async rename(entry: Entry, name: string): Promise<void> {
		if (name === entry.name) return;
		await this.#run([entry], name, async () => {
			try {
				const { entry: renamed } = await catalog.renameEntry(
					create(RenameEntryRequestSchema, {
						spaceId: entry.spaceId,
						entryId: entry.id,
						name,
						expectedRevision: this.#sender.revisionOf(entry)
					})
				);
				if (renamed) this.#sender.remember(renamed);
				await this.#write([entry], renamed);
			} catch (error) {
				this.#toasts.show(storageErrorMessage(error));
				return isOutdated(error);
			}
			return true;
		});
	}

	async move(entries: Entry[], target: Target): Promise<void> {
		await this.#runBulk(
			entries,
			({ requestId, items }) =>
				catalog.bulkMoveEntries(
					create(BulkMoveEntriesRequestSchema, {
						spaceId: entries[0].spaceId,
						requestId,
						items,
						parentId: target.folderId || undefined,
						targetSpaceId: target.spaceId === entries[0].spaceId ? undefined : target.spaceId
					})
				),
			({ done }) => [
				done.length === entries.length
					? `Przeniesiono do: ${target.label}`
					: `Przeniesiono ${done.length} z ${entries.length}.`
			]
		);
		// Links go along to the other space.
		if (entries.length && target.spaceId !== entries[0].spaceId)
			void this.#client.invalidateQueries({ queryKey: keys.allShares(this.#account) });
	}

	async trash(entries: Entry[]): Promise<void> {
		await this.#runBulk(
			entries,
			({ requestId, items }) =>
				trash.bulkTrashEntries(
					create(BulkTrashEntriesRequestSchema, { spaceId: entries[0].spaceId, requestId, items })
				),
			({ done }) => [
				done.length === entries.length ? `W koszu: ${done.length}` : `W koszu: ${done.length} z ${entries.length}.`,
				() => void this.#restore(done)
			]
		);
	}

	/** Fails with the server's error; a repeated attempt with the same name must reuse `requestId`. */
	async createFolder(spaceId: string, folderId: string, name: string, requestId: string): Promise<Entry> {
		const request = create(CreateFolderRequestSchema, { spaceId, parentId: folderId || undefined, name, requestId });
		const { entry } = await sendTwice(() => catalog.createFolder(request));
		if (!entry) throw new Error('Nie udało się utworzyć folderu.');
		this.refresh();
		this.#toasts.show(`Utworzono: ${entry.name}`);
		return entry;
	}

	/** Loads the visible lists again and marks the others as out of date. */
	refresh(): void {
		void this.#client.invalidateQueries({ queryKey: keys.lists(this.#account) });
		void this.#client.invalidateQueries({ queryKey: keys.paths(this.#account) });
	}

	async #restore(entries: Entry[]): Promise<void> {
		const send: Send = ({ requestId, items }) =>
			trash.bulkRestoreEntries(
				create(BulkRestoreEntriesRequestSchema, { spaceId: entries[0].spaceId, requestId, items })
			);
		const { done, error } = await this.#sender.send(entries, send);
		this.refresh();
		const text = done.length === entries.length ? `Przywrócono: ${done.length}` : `Przywrócono ${done.length} z ${entries.length}.`;
		this.#toasts.show(error === undefined ? text : done.length ? `${text} ${storageErrorMessage(error)}` : storageErrorMessage(error));
	}

	async #runBulk(entries: Entry[], send: Send, message: (outcome: Outcome) => [string, (() => void)?]): Promise<void> {
		if (!entries.length) return;
		await this.#run(entries, undefined, async (dropFailed) => {
			const outcome = await this.#sender.send(entries, send);
			const { done, failed, error } = outcome;
			dropFailed(failed);
			if (done.length) {
				await this.#write(done);
				const [text, undo] = message(outcome);
				this.#toasts.show(error === undefined ? text : `${text} ${storageErrorMessage(error)}`, undo);
			} else this.#toasts.show(storageErrorMessage(error));
			return done.length > 0 || isOutdated(error);
		});
	}

	/** Shows the change, waits for its turn, and takes the layer away when `work` ends. */
	async #run(
		entries: Entry[],
		name: string | undefined,
		work: (dropFailed: (failed: Entry[]) => void) => Promise<boolean>
	): Promise<void> {
		const layer = Symbol();
		const show = (shown: Entry[]) => this.#layers.set(layer, { ids: idsOf(shown), name });
		show(entries);
		try {
			const outdated = await this.#sender.inTurn(entries, () =>
				work((failed) => show(entries.filter((entry) => !failed.includes(entry))))
			);
			if (outdated) this.refresh();
		} finally {
			this.#layers.delete(layer);
		}
	}

	/** Puts the result in the loaded lists; an answer asked for before the change must not undo it. */
	async #write(changed: Entry[], replacement?: Entry): Promise<void> {
		const queryKey = keys.lists(this.#account);
		await this.#client.cancelQueries({ queryKey });
		const ids = idsOf(changed);
		const next = <T>(items: T[], entryOf: (item: T) => Entry | undefined, wrap: (item: T, entry: Entry) => T): T[] =>
			items.flatMap((item) => {
				const entry = entryOf(item);
				if (!entry || !ids.has(entry.id)) return [item];
				return replacement ? [wrap(item, replacement)] : [];
			});
		this.#client.setQueriesData<InfiniteData<ListPage, string>>(
			{ queryKey },
			(data) =>
				data && {
					...data,
					pages: data.pages.map((page) =>
						'results' in page
							? { ...page, results: next(page.results, (hit) => hit.entry, (hit, entry) => ({ ...hit, entry })) }
							: { ...page, entries: next(page.entries, (entry) => entry, (_, entry) => entry) }
					)
				}
		);
	}
}

export const [getChanges, setChanges] = createContext<Changes>();
