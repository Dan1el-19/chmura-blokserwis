import { create } from '@bufbuild/protobuf';
import type { InfiniteData, QueryClient } from '@tanstack/svelte-query';
import { createContext } from 'svelte';
import { SvelteMap } from 'svelte/reactivity';
import { catalog, trash } from '#lib/api.js';
import {
	BulkDeletePermanentlyRequestSchema,
	BulkMoveEntriesRequestSchema,
	BulkRestoreEntriesRequestSchema,
	BulkTrashEntriesRequestSchema,
	CreateFolderRequestSchema,
	GetEntryRequestSchema,
	ListEntriesRequestSchema,
	RenameEntryRequestSchema,
	RestoreEntryRequestSchema,
	type Entry,
	type ListEntriesResponse,
	type ListTrashResponse,
	type SearchEntriesResponse,
	type Space
} from '#lib/gen/unisourcecfl/catalog/v1/catalog_pb.js';
import { Code, ConnectError } from '@connectrpc/connect';
import { nextAvailableUploadName, uploadNameKey } from '#lib/upload-conflict.js';
import { storageErrorMessage } from '#lib/storage-error.js';
import type { Account } from '../auth/session.svelte.js';
import type { Toasts } from '../ui/toast.svelte.js';
import { VIEWS } from '../paths.js';
import { idsOf, isOutdated, lostConnection, Sender, sendTwice, takenNames, type Outcome, type Send } from './batches.js';
import { spaceIdOf } from './catalog.js';
import { keys } from './keys.js';

export type Target = { spaceId: string; folderId: string; label: string };
type ListPage = ListEntriesResponse | SearchEntriesResponse | ListTrashResponse;
/** An entry of the trash whose name is taken; `occupant` is what has the name. */
export type NameClash = { entry: Entry; occupant: Entry | undefined };
export type ClashChoice = 'both' | 'replace';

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
				() => void this.#undoTrash(done)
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

	/** Restores from the trash and returns the entries that need a decision, because their names are taken. */
	async restore(entries: Entry[]): Promise<NameClash[]> {
		const clashes: NameClash[] = [];
		if (!entries.length) return clashes;
		await this.#run(entries, undefined, async (dropFailed) => {
			const { done, failed, error: refusal } = await this.#sender.send(entries, ({ requestId, items }) =>
				trash.bulkRestoreEntries(
					create(BulkRestoreEntriesRequestSchema, { spaceId: entries[0].spaceId, requestId, items })
				)
			);
			let error = failed.length && lostConnection(refusal) ? refusal : undefined;
			/** Entries whose folder is gone, so they came back at the top. */
			let lifted = 0;
			// One request for many entries refuses those without a folder; one request for each lets them back.
			for (const entry of error ? [] : failed) {
				try {
					const restored = await this.#restoreOne(entry);
					done.push(entry);
					if (restored.parentId !== entry.parentId) lifted++;
				} catch (cause) {
					try {
						if (!(cause instanceof ConnectError && cause.code === Code.AlreadyExists)) throw cause;
						clashes.push({ entry, occupant: await this.#occupantOf(entry) });
					} catch (cause) {
						error ??= cause;
					}
				}
			}
			dropFailed(entries.filter((entry) => !done.includes(entry)));
			await this.#write(done);
			this.#announceRestored(done.length, entries, lifted, error);
			return true;
		});
		return clashes;
	}

	/** Restores an entry whose name is taken, under another name or in place of the other file. */
	async settle({ entry, occupant }: NameClash, choice: ClashChoice): Promise<void> {
		await this.#run([entry], undefined, async () => {
			try {
				if (choice === 'replace' && occupant) {
					await this.#restoreOne(entry, { replaceEntryId: occupant.id, replaceExpectedRevision: occupant.revision });
					// Its links now lead to the other file.
					void this.#client.invalidateQueries({ queryKey: keys.allShares(this.#account) });
				} else {
					const newName = nextAvailableUploadName(entry.name, takenNames(await this.#siblingsOf(entry)));
					await this.#restoreOne(entry, { newName });
					this.#toasts.show(`Przywrócono jako ${newName}`);
				}
				await this.#write([entry]);
				if (choice === 'replace') this.#toasts.show('Zastąpiono plik');
			} catch (error) {
				this.#toasts.show(storageErrorMessage(error));
			}
			return true;
		});
	}

	/** Entries stay on the list until the server takes them, because this cannot be undone. */
	async deleteForever(entries: Entry[]): Promise<void> {
		if (!entries.length) return;
		const { done, error } = await this.#sender.inTurn(entries, () =>
			this.#sender.send(entries, ({ requestId, items }) =>
				trash.bulkDeletePermanently(
					create(BulkDeletePermanentlyRequestSchema, { spaceId: entries[0].spaceId, requestId, items })
				)
			)
		);
		if (done.length) await this.#write(done);
		const text = done.length === entries.length ? 'Usunięto na zawsze' : `Usunięto ${done.length} z ${entries.length}.`;
		this.#toasts.show([done.length && text, error !== undefined && storageErrorMessage(error)].filter(Boolean).join(' '));
		if (done.length || isOutdated(error)) this.refresh();
	}

	async #undoTrash(entries: Entry[]): Promise<void> {
		const clashes = await this.restore(entries);
		if (clashes.length) this.#toasts.show(`Nazwa jest już zajęta. W koszu: ${clashes.map(({ entry }) => entry.name).join(', ')}`);
	}

	async #restoreOne(
		entry: Entry,
		choice: { newName?: string; replaceEntryId?: string; replaceExpectedRevision?: number } = {}
	): Promise<Entry> {
		const { entry: restored } = await trash.restoreEntry(
			create(RestoreEntryRequestSchema, {
				spaceId: entry.spaceId,
				entryId: entry.id,
				expectedRevision: this.#sender.revisionOf(entry),
				...choice
			})
		);
		if (!restored) throw new Error('Nie udało się przywrócić elementu.');
		this.#sender.remember(restored);
		return restored;
	}

	#announceRestored(done: number, entries: Entry[], lifted: number, error: unknown): void {
		const parts: string[] = [];
		if (error !== undefined) {
			if (done) parts.push(`Przywrócono ${done} z ${entries.length}.`);
			parts.push(storageErrorMessage(error));
		} else if (done) {
			const place = lifted ? this.#labelOf(entries[0].spaceId) : '';
			if (done === lifted) parts.push(`Przywrócono do: ${place}`);
			else parts.push(done === 1 ? 'Przywrócono' : `Przywrócono: ${done}`, ...(lifted ? [`(w tym ${lifted} do: ${place})`] : []));
		}
		if (parts.length) this.#toasts.show(parts.join(' '));
	}

	#labelOf(spaceId: string): string {
		const spaces = this.#client.getQueryData<Space[]>(keys.spaces(this.#account));
		return VIEWS.find(({ view }) => spaceIdOf(spaces, view) === spaceId)?.label ?? 'folder główny';
	}

	/** What lies where the entry would come back: in its folder, or at the top when the folder is gone. */
	async #siblingsOf(entry: Entry): Promise<Entry[]> {
		const { spaceId } = entry;
		let parentId = entry.parentId;
		if (parentId)
			try {
				await catalog.getEntry(create(GetEntryRequestSchema, { spaceId, entryId: parentId }));
			} catch (error) {
				if (!(error instanceof ConnectError && error.code === Code.NotFound)) throw error;
				parentId = undefined;
			}
		const siblings: Entry[] = [];
		let pageToken = '';
		do {
			const page = await catalog.listEntries(create(ListEntriesRequestSchema, { spaceId, parentId, pageSize: 100, pageToken }));
			siblings.push(...page.entries);
			pageToken = page.nextPageToken;
		} while (pageToken);
		return siblings;
	}

	async #occupantOf(entry: Entry): Promise<Entry | undefined> {
		const key = uploadNameKey(entry.name);
		return (await this.#siblingsOf(entry)).find((sibling) => uploadNameKey(sibling.name) === key);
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
							: 'items' in page
								? { ...page, items: next(page.items, (item) => item.entry, (item, entry) => ({ ...item, entry })) }
							: { ...page, entries: next(page.entries, (entry) => entry, (_, entry) => entry) }
					)
				}
		);
	}
}

export const [getChanges, setChanges] = createContext<Changes>();
