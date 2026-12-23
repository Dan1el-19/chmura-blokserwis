import { create } from '@bufbuild/protobuf';
import { Code, ConnectError } from '@connectrpc/connect';
import { infiniteQueryOptions, queryOptions, type InfiniteData, type QueryClient } from '@tanstack/svelte-query';
import { catalog, identity } from '#lib/api.js';
import {
	CatalogFileType,
	CatalogSortBy,
	CatalogSortDirection,
	EntryKind,
	GetEntryRequestSchema,
	GetSpacesRequestSchema,
	ListEntriesRequestSchema,
	SearchEntriesRequestSchema,
	SpaceKind,
	type Entry,
	type ListEntriesResponse,
	type SearchEntriesResponse,
	type Space
} from '#lib/gen/unisourcecfl/catalog/v1/catalog_pb.js';
import { GetMeRequestSchema } from '#lib/gen/unisourcecfl/identity/v1/identity_pb.js';
import type { Account } from '../auth/session.svelte.js';
import type { View } from '../paths.js';
import { keys } from './keys.js';

const PAGE_SIZE = 50;

export type SortBy = 'NAME' | 'CREATED_AT' | 'MODIFIED_AT' | 'SIZE';
export type FileType = 'ALL' | 'IMAGE' | 'PDF' | 'AUDIO' | 'VIDEO' | 'TEXT' | 'OTHER';
export type EntriesQuery = {
	spaceId: string;
	folderId: string;
	sortBy: SortBy;
	direction: 'ASC' | 'DESC';
	fileType?: FileType;
};
export type SearchQuery = EntriesQuery & { text: string };
/** `path` leads from the top of the space to the folder that holds the entry. */
export type SearchHit = { entry: Entry; path: Entry[] };

export class FolderNotFoundError extends Error {
	constructor() {
		super('Nie znaleziono tego folderu.');
	}
}

export function spacesOptions(account: Account) {
	return queryOptions({
		queryKey: keys.spaces(account),
		queryFn: async ({ signal }) => {
			const [, { spaces }] = await Promise.all([
				identity.getMe(create(GetMeRequestSchema), { signal }),
				catalog.getSpaces(create(GetSpacesRequestSchema), { signal })
			]);
			return spaces;
		}
	});
}

export function spaceIdOf(spaces: Space[] | undefined, view: View): string | undefined {
	const kind = view === 'personal' ? SpaceKind.PRIVATE : SpaceKind.SHARED;
	return spaces?.find((space) => space.kind === kind)?.id;
}

/** An entry can move to the next page between two requests, so later copies are dropped. */
function flattenPages(data: InfiniteData<ListEntriesResponse, string>): Entry[] {
	const byId = new Map<string, Entry>();
	for (const page of data.pages)
		for (const entry of page.entries) if (!byId.has(entry.id)) byId.set(entry.id, entry);
	return [...byId.values()];
}

function flattenHits(data: InfiniteData<SearchEntriesResponse, string>): SearchHit[] {
	const byId = new Map<string, SearchHit>();
	for (const page of data.pages)
		for (const { entry, path } of page.results)
			if (entry && !byId.has(entry.id)) byId.set(entry.id, { entry, path });
	return [...byId.values()];
}

function listRequest(query: EntriesQuery, pageToken: string) {
	return {
		spaceId: query.spaceId,
		parentId: query.folderId || undefined,
		pageSize: PAGE_SIZE,
		pageToken,
		sortBy: CatalogSortBy[query.sortBy],
		sortDirection: CatalogSortDirection[query.direction],
		fileType:
			query.fileType && query.fileType !== 'ALL' ? CatalogFileType[query.fileType] : CatalogFileType.UNSPECIFIED
	};
}

/** Keeps the rows on screen while the same folder loads in another order or for another text. */
function sameFolder<T>(query: EntriesQuery) {
	return (previous: T | undefined, from: { queryKey: readonly unknown[] } | undefined): T | undefined => {
		const old = from?.queryKey.at(-1) as EntriesQuery | undefined;
		return old?.spaceId === query.spaceId && old.folderId === query.folderId ? previous : undefined;
	};
}

export function entriesOptions(account: Account, query: EntriesQuery) {
	return infiniteQueryOptions({
		queryKey: keys.entries(account, query),
		queryFn: ({ pageParam, signal }) =>
			catalog.listEntries(
				create(ListEntriesRequestSchema, listRequest(query, pageParam)),
				{ signal }
			),
		initialPageParam: '',
		getNextPageParam: (page) => page.nextPageToken || undefined,
		placeholderData: sameFolder(query),
		select: flattenPages
	});
}

/** Searches the open folder with everything below it, or the whole space at the top. */
export function searchOptions(account: Account, query: SearchQuery) {
	return infiniteQueryOptions({
		queryKey: keys.search(account, query),
		queryFn: ({ pageParam, signal }) =>
			catalog.searchEntries(
				create(SearchEntriesRequestSchema, { ...listRequest(query, pageParam), query: query.text }),
				{ signal }
			),
		initialPageParam: '',
		getNextPageParam: (page) => page.nextPageToken || undefined,
		placeholderData: sameFolder(query),
		select: flattenHits
	});
}

/** Folders from the top of the space down to `folderId`. */
export function pathOptions(account: Account, spaceId: string, folderId: string) {
	return queryOptions({
		queryKey: keys.path(account, spaceId, folderId),
		queryFn: async ({ signal }) => {
			const path: Entry[] = [];
			const visited = new Set<string>();
			let id: string | undefined = folderId;
			while (id) {
				if (visited.has(id)) throw new FolderNotFoundError();
				visited.add(id);
				const entry = await getFolder(spaceId, id, signal);
				path.unshift(entry);
				id = entry.parentId;
			}
			return path;
		}
	});
}

/**
 * The path to a folder put together from lists and paths loaded before, so its name shows at once.
 * Nothing when any part of it is unknown.
 */
export function knownPath(client: QueryClient, account: Account, spaceId: string, folderId: string): Entry[] | undefined {
	const known = new Map<string, Entry>();
	const queryKey = keys.entriesOf(account, spaceId);
	for (const [, data] of client.getQueriesData<InfiniteData<ListEntriesResponse, string>>({ queryKey }))
		for (const page of data?.pages ?? []) for (const entry of page.entries) known.set(entry.id, entry);
	for (const [, folders] of client.getQueriesData<Entry[]>({ queryKey: keys.paths(account) }))
		for (const folder of folders ?? []) known.set(folder.id, folder);

	const path: Entry[] = [];
	let id: string | undefined = folderId;
	while (id) {
		const folder = known.get(id);
		if (folder?.kind !== EntryKind.FOLDER || folder.spaceId !== spaceId || path.includes(folder)) return undefined;
		path.unshift(folder);
		id = folder.parentId;
	}
	return path;
}

async function getFolder(spaceId: string, entryId: string, signal: AbortSignal): Promise<Entry> {
	try {
		const { entry } = await catalog.getEntry(create(GetEntryRequestSchema, { spaceId, entryId }), { signal });
		if (entry?.kind === EntryKind.FOLDER && entry.spaceId === spaceId) return entry;
	} catch (error) {
		if (!(error instanceof ConnectError && error.code === Code.NotFound)) throw error;
	}
	throw new FolderNotFoundError();
}
