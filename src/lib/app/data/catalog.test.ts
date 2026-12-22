import { Code, ConnectError } from '@connectrpc/connect';
import { InfiniteQueryObserver, type QueryClient } from '@tanstack/svelte-query';
import { beforeEach, expect, it, vi } from 'vitest';
import { entriesOptions, pathOptions, searchOptions, spacesOptions, type EntriesQuery } from './catalog.js';
import { createAppQueryClient } from './client.js';
import { keys } from './keys.js';

const { listEntries, searchEntries, getEntry, getMe, getSpaces } = vi.hoisted(() => ({
	listEntries: vi.fn(),
	searchEntries: vi.fn(),
	getEntry: vi.fn(),
	getMe: vi.fn(),
	getSpaces: vi.fn()
}));
vi.mock('#lib/api.js', () => ({ identity: { getMe }, catalog: { listEntries, searchEntries, getEntry, getSpaces } }));

const alice = { userId: 'alice', sessionId: 's1' };
const query: EntriesQuery = { spaceId: 'main', folderId: '', sortBy: 'MODIFIED_AT', direction: 'DESC' };
let client: QueryClient;
beforeEach(() => {
	vi.resetAllMocks();
	client = createAppQueryClient();
});

it('pobiera kolejne strony i usuwa powtórzony plik', async () => {
	listEntries
		.mockResolvedValueOnce({ entries: [{ id: 'a' }, { id: 'b' }], nextPageToken: 't2' })
		.mockResolvedValueOnce({ entries: [{ id: 'b' }, { id: 'c' }], nextPageToken: '' });
	const observer = new InfiniteQueryObserver(client, entriesOptions(alice, query));
	await observer.refetch();
	await observer.fetchNextPage();
	expect(observer.getCurrentResult().data?.map((e) => e.id)).toEqual(['a', 'b', 'c']);
	expect(observer.getCurrentResult().hasNextPage).toBe(false);
	expect(listEntries.mock.calls[0][0]).toMatchObject({ sortBy: 4, sortDirection: 2, pageToken: '' });
	expect(listEntries.mock.calls[1][0]).toMatchObject({ spaceId: 'main', pageSize: 50, pageToken: 't2' });
});

it('klucz rozróżnia konto i sesję', () => {
	expect(keys.entries(alice, query)).not.toEqual(keys.entries({ ...alice, sessionId: 's2' }, query));
	expect(keys.entries(alice, query)).not.toEqual(keys.entries({ ...alice, userId: 'bob' }, query));
	expect(keys.entries(alice, query).slice(0, 3)).toEqual(keys.all(alice));
});

it('nie ponawia braku uprawnień ani braku elementu, a błąd sieci ponawia dwa razy', () => {
	const retry = createAppQueryClient().getDefaultOptions().queries!.retry as (n: number, e: Error) => boolean;
	expect(retry(0, new ConnectError('', Code.PermissionDenied))).toBe(false);
	expect(retry(0, new ConnectError('', Code.NotFound))).toBe(false);
	expect(retry(0, new ConnectError('', Code.Unauthenticated))).toBe(false);
	expect([0, 1, 2].map((n) => retry(n, new ConnectError('', Code.Unavailable)))).toEqual([true, true, false]);
});

it('przestrzenie wczytują się razem z kontem', async () => {
	getMe.mockResolvedValue({});
	getSpaces.mockResolvedValue({ spaces: [{ id: 'main', kind: 1 }] });
	expect(await client.fetchQuery(spacesOptions(alice))).toEqual([{ id: 'main', kind: 1 }]);
	expect(getMe).toHaveBeenCalledTimes(1);
});

it('ścieżka prowadzi od góry do folderu', async () => {
	getEntry.mockImplementation(async ({ entryId }) => ({
		entry: { id: entryId, spaceId: 'main', kind: 1, parentId: entryId === 'x' ? 'top' : undefined }
	}));
	const path = await client.fetchQuery(pathOptions(alice, 'main', 'x'));
	expect(path.map((e) => e.id)).toEqual(['top', 'x']);
	expect(await client.fetchQuery(pathOptions(alice, 'main', ''))).toEqual([]);
});

it.each([
	['plik', { id: 'x', spaceId: 'main', kind: 2 }],
	['element z innej przestrzeni', { id: 'x', spaceId: 'personal', kind: 1 }],
	['zapętlenie', { id: 'x', spaceId: 'main', kind: 1, parentId: 'x' }],
	['brak elementu', undefined]
])('ścieżka odrzuca: %s', async (_, entry) => {
	getEntry.mockResolvedValue({ entry });
	await expect(client.fetchQuery(pathOptions(alice, 'main', 'x'))).rejects.toThrow('Nie znaleziono tego folderu.');
});

it('ścieżka odróżnia usunięty folder od zerwanego połączenia', async () => {
	getEntry.mockRejectedValueOnce(new ConnectError('', Code.NotFound));
	await expect(client.fetchQuery(pathOptions(alice, 'main', 'x'))).rejects.toThrow('Nie znaleziono tego folderu.');
	const offline = new ConnectError('', Code.Unavailable);
	getEntry.mockRejectedValueOnce(offline);
	await expect(client.fetchQuery({ ...pathOptions(alice, 'main', 'x'), retry: false })).rejects.toBe(offline);
});

it('szukanie obejmuje folder z zapytania, a ten sam tekst gdzie indziej to osobny wynik', async () => {
	searchEntries.mockResolvedValue({ results: [{ entry: { id: 'a' }, path: [] }], nextPageToken: '' });
	const top = { ...query, text: 'umowa', fileType: 'PDF' as const };
	const observer = new InfiniteQueryObserver(client, searchOptions(alice, top));
	await observer.refetch();
	expect(observer.getCurrentResult().data).toEqual([{ entry: { id: 'a' }, path: [] }]);
	expect(searchEntries.mock.calls[0][0]).toMatchObject({ query: 'umowa', fileType: 2 });
	expect(searchEntries.mock.calls[0][0].parentId).toBeUndefined();

	await client.fetchInfiniteQuery(searchOptions(alice, { ...top, folderId: 'f1' }));
	expect(searchEntries.mock.calls[1][0]).toMatchObject({ parentId: 'f1' });
});
