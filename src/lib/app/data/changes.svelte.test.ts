import { Code, ConnectError } from '@connectrpc/connect';
import { InfiniteQueryObserver, type QueryClient } from '@tanstack/svelte-query';
import { beforeEach, expect, it, vi } from 'vitest';
import type { Entry } from '#lib/gen/unisourcecfl/catalog/v1/catalog_pb.js';
import { Toasts } from '../ui/toast.svelte.js';
import { entriesOptions, searchOptions, type EntriesQuery } from './catalog.js';
import { Changes } from './changes.svelte.js';
import { createAppQueryClient } from './client.js';
import { keys } from './keys.js';

const api = vi.hoisted(() => ({
	catalog: {
		listEntries: vi.fn(),
		searchEntries: vi.fn(),
		renameEntry: vi.fn(),
		bulkMoveEntries: vi.fn(),
		createFolder: vi.fn(),
		getEntry: vi.fn()
	},
	trash: { bulkTrashEntries: vi.fn(), bulkRestoreEntries: vi.fn(), restoreEntry: vi.fn(), bulkDeletePermanently: vi.fn() }
}));
vi.mock('#lib/api.js', () => ({ identity: {}, ...api }));

const alice = { userId: 'alice', sessionId: 's1' };
const query: EntriesQuery = { spaceId: 'main', folderId: '', sortBy: 'NAME', direction: 'ASC' };
const file = (id: string, revision = 1) => ({ id, name: id, spaceId: 'main', kind: 2, revision }) as Entry;
const names = (entries: Entry[]) => entries.map((entry) => entry.name);
const CONFLICT = 'Ten element zmienił się w międzyczasie. Widok został odświeżony; ponów akcję.';
type Request = { items: { entryId: string }[] };
/** Answers success for every entry apart from the listed ones. */
const answer =
	(errors: Record<string, string> = {}) =>
	async ({ items }: Request) => ({
		results: items.map(({ entryId }) => ({ entryId, success: !errors[entryId], error: errors[entryId] ?? '' }))
	});

let client: QueryClient;
let toasts: Toasts;
let changes: Changes;
beforeEach(() => {
	vi.resetAllMocks();
	client = createAppQueryClient();
	toasts = new Toasts();
	changes = new Changes(client, alice, toasts);
	api.trash.bulkTrashEntries.mockImplementation(answer());
	api.trash.bulkRestoreEntries.mockImplementation(answer());
	api.catalog.bulkMoveEntries.mockImplementation(answer());
});

it('nieudana zmiana cofa tylko siebie', async () => {
	const [a, b] = [file('a'), file('b')];
	const first = Promise.withResolvers<unknown>();
	api.trash.bulkTrashEntries.mockReturnValueOnce(first.promise).mockReturnValueOnce(new Promise(() => {}));
	void changes.trash([a]);
	void changes.trash([b]);
	expect(names(changes.apply([a, b]))).toEqual([]);
	first.resolve({ results: [{ entryId: 'a', success: false, error: 'REVISION_CONFLICT' }] });
	await vi.waitFor(() => expect(names(changes.apply([a, b]))).toEqual(['a']));
	expect(toasts.current).toEqual({ text: CONFLICT });
});

it('„Cofnij” przywraca z numerem wersji po wyrzuceniu', async () => {
	await changes.trash([file('a', 4)]);
	expect(toasts.current?.text).toBe('W koszu: 1');
	toasts.current?.undo?.();
	await vi.waitFor(() => expect(toasts.current?.text).toBe('Przywrócono'));
	expect(api.trash.bulkRestoreEntries.mock.lastCall?.[0].items).toMatchObject([{ entryId: 'a', expectedRevision: 5 }]);
});

it('dzieli 101 plików na dwie paczki', async () => {
	await changes.trash(Array.from({ length: 101 }, (_, index) => file(`p${index}`)));
	const requests = api.trash.bulkTrashEntries.mock.calls.map(([request]) => request);
	expect(requests.map((request) => request.items.length)).toEqual([100, 1]);
	expect(requests[0].requestId).not.toBe(requests[1].requestId);
	expect(toasts.current?.text).toBe('W koszu: 101');
});

it('po zerwanym połączeniu powtarza raz tę samą prośbę', async () => {
	api.trash.bulkTrashEntries.mockRejectedValue(new ConnectError('Failed to fetch', Code.Unknown));
	const a = file('a');
	await changes.trash([a]);
	const ids = api.trash.bulkTrashEntries.mock.calls.map(([request]) => request.requestId);
	expect(ids).toEqual([ids[0], ids[0]]);
	expect(names(changes.apply([a]))).toEqual(['a']);
	expect(toasts.current?.text).toContain('Brak połączenia');
});

it('przy częściowym błędzie wraca tylko nieudany plik i widać powód', async () => {
	api.catalog.bulkMoveEntries.mockImplementation(answer({ b: 'ALREADY_EXISTS' }));
	const files = [file('a'), file('b'), file('c')];
	api.catalog.listEntries.mockResolvedValue({ entries: files, nextPageToken: '' });
	const observer = new InfiniteQueryObserver(client, entriesOptions(alice, query));
	observer.subscribe(() => {});
	await observer.refetch();
	api.catalog.listEntries.mockReturnValue(new Promise(() => {}));
	await changes.move(files, { spaceId: 'personal', folderId: 'f1', label: 'Umowy' });
	expect(toasts.current?.text).toBe('Przeniesiono 2 z 3. Element o tej nazwie już istnieje.');
	expect(names(changes.apply(observer.getCurrentResult().data!))).toEqual(['b']);
	expect(api.catalog.bulkMoveEntries.mock.calls[0][0]).toMatchObject({ spaceId: 'main', targetSpaceId: 'personal', parentId: 'f1' });
});

it('odpowiedź wysłana przed zmianą nie przywraca pliku', async () => {
	const stale = Promise.withResolvers<unknown>();
	const [a, b] = [file('a'), file('b')];
	api.catalog.listEntries
		.mockResolvedValueOnce({ entries: [a, b], nextPageToken: '' })
		.mockReturnValueOnce(stale.promise)
		.mockResolvedValue({ entries: [b], nextPageToken: '' });
	const observer = new InfiniteQueryObserver(client, entriesOptions(alice, query));
	const seen: string[][] = [];
	await observer.refetch();
	const unsubscribe = observer.subscribe(({ data }) => seen.push(names(changes.apply(data ?? []))));
	void observer.refetch();
	await changes.trash([a]);
	stale.resolve({ entries: [a, b], nextPageToken: '' });
	await vi.waitFor(() => expect(api.catalog.listEntries).toHaveBeenCalledTimes(3));
	await vi.waitFor(() => expect(observer.getCurrentResult().isFetching).toBe(false));
	unsubscribe();
	expect(seen.slice(1).every((list) => !list.includes('a'))).toBe(true);
	expect(names(observer.getCurrentResult().data!)).toEqual(['b']);
});

it('zmiana nazwy widać od razu, także w wynikach szukania, a kolejna zmiana ma nowy numer wersji', async () => {
	const a = file('a', 3);
	api.catalog.searchEntries.mockResolvedValue({ results: [{ entry: a, path: [] }], nextPageToken: '' });
	const observer = new InfiniteQueryObserver(client, searchOptions(alice, { ...query, text: 'a' }));
	observer.subscribe(() => {});
	await observer.refetch();
	api.catalog.searchEntries.mockReturnValue(new Promise(() => {}));
	const renamed = Promise.withResolvers<unknown>();
	api.catalog.renameEntry.mockReturnValue(renamed.promise);
	const rename = changes.rename(a, 'nowa');
	expect(names(changes.apply([a]))).toEqual(['nowa']);
	const remove = changes.trash([a]);
	renamed.resolve({ entry: { ...a, name: 'nowa', revision: 4 } });
	await rename;
	expect(observer.getCurrentResult().data?.[0].entry.name).toBe('nowa');
	await remove;
	expect(api.trash.bulkTrashEntries.mock.calls[0][0].items).toMatchObject([{ expectedRevision: 4 }]);
});

it('ta sama nazwa nic nie wysyła, a odrzucona wraca', async () => {
	const a = file('a');
	await changes.rename(a, 'a');
	expect(api.catalog.renameEntry).not.toHaveBeenCalled();
	api.catalog.renameEntry.mockRejectedValue(new ConnectError('ALREADY_EXISTS', Code.AlreadyExists));
	await changes.rename(a, 'b');
	expect(names(changes.apply([a]))).toEqual(['a']);
	expect(toasts.current?.text).toBe('Element o tej nazwie już istnieje.');
});

it('nowy folder oddaje błąd oknu, a po sukcesie odświeża listy', async () => {
	api.catalog.createFolder.mockRejectedValueOnce(new ConnectError('ALREADY_EXISTS', Code.AlreadyExists));
	await expect(changes.createFolder('main', '', 'Umowy', 'r1')).rejects.toThrow();
	expect(toasts.current).toBeNull();
	api.catalog.createFolder.mockResolvedValue({ entry: { ...file('f'), name: 'Umowy' } });
	const refresh = vi.spyOn(client, 'invalidateQueries');
	await changes.createFolder('main', 'f0', 'Umowy', 'r2');
	expect(api.catalog.createFolder.mock.lastCall?.[0]).toMatchObject({ parentId: 'f0', requestId: 'r2' });
	expect(refresh).toHaveBeenCalled();
	expect(toasts.current?.text).toBe('Utworzono: Umowy');
});

const space = (id: string, kind: number) => ({ id, kind });
const taken = () => new ConnectError('ALREADY_EXISTS', Code.AlreadyExists);

it('odrzucone zbiorczo przywraca pojedynczo, a zajęte nazwy oddaje do decyzji', async () => {
	client.setQueryData(keys.spaces(alice), [space('main', 1)]);
	const [a, b, c] = [file('a'), { ...file('b'), parentId: 'usuniety' } as Entry, file('c.pdf')];
	const occupant = file('C.pdf', 7);
	api.trash.bulkRestoreEntries.mockImplementation(answer({ b: 'REVISION_CONFLICT', 'c.pdf': 'ALREADY_EXISTS' }));
	api.trash.restoreEntry.mockImplementation(async ({ entryId }) => {
		if (entryId === 'c.pdf') throw taken();
		return { entry: { ...file('b', 2), parentId: undefined } };
	});
	api.catalog.listEntries
		.mockResolvedValueOnce({ entries: [file('x')], nextPageToken: 't2' })
		.mockResolvedValueOnce({ entries: [occupant], nextPageToken: '' });
	expect(await changes.restore([a, b, c])).toEqual([{ entry: c, occupant }]);
	expect(toasts.current?.text).toBe('Przywrócono: 2 (w tym 1 do: Pliki wspólne)');
	expect(names(changes.apply([a, b, c]))).toEqual(['a', 'b', 'c.pdf']);
});

it('plik bez folderu wraca na górę i komunikat to mówi', async () => {
	client.setQueryData(keys.spaces(alice), [space('main', 1)]);
	api.trash.bulkRestoreEntries.mockImplementation(answer({ a: 'REVISION_CONFLICT' }));
	api.trash.restoreEntry.mockResolvedValue({ entry: file('a', 2) });
	await changes.restore([{ ...file('a'), parentId: 'usuniety' } as Entry]);
	expect(toasts.current?.text).toBe('Przywrócono do: Pliki wspólne');
});

it.each([
	[Code.Unavailable, 'Brak połączenia'],
	[Code.PermissionDenied, 'nie ma dostępu']
])('gdy cała prośba przepadnie (%i), nie próbuje pojedynczo', async (code, text) => {
	api.trash.bulkRestoreEntries.mockRejectedValue(new ConnectError('', code));
	expect(await changes.restore([file('a')])).toEqual([]);
	expect(api.trash.restoreEntry).not.toHaveBeenCalled();
	expect(toasts.current?.text).toContain(text);
});

it('mówi, że minęło 30 dni', async () => {
	api.trash.bulkRestoreEntries.mockImplementation(answer({ a: 'TRASH_EXPIRED' }));
	api.trash.restoreEntry.mockRejectedValue(new ConnectError('TRASH_EXPIRED', Code.FailedPrecondition));
	await changes.restore([file('a')]);
	expect(toasts.current?.text).toBe('Minęło 30 dni i tego elementu nie da się już przywrócić.');
});

it('„Zachowaj oba” wybiera pierwszą wolną nazwę ze wszystkich stron folderu', async () => {
	const entry = { ...file('Plan.pdf', 3), parentId: 'f1' } as Entry;
	api.catalog.getEntry.mockResolvedValue({ entry: file('f1') });
	api.catalog.listEntries
		.mockResolvedValueOnce({ entries: [file('Plan.pdf')], nextPageToken: 't2' })
		.mockResolvedValueOnce({ entries: [file('plan (1).PDF')], nextPageToken: '' });
	api.trash.restoreEntry.mockResolvedValue({ entry: file('Plan.pdf', 4) });
	await changes.settle({ entry, occupant: file('Plan.pdf') }, 'both');
	expect(api.catalog.listEntries.mock.calls.map(([request]) => request.parentId)).toEqual(['f1', 'f1']);
	expect(api.trash.restoreEntry.mock.calls[0][0]).toMatchObject({ expectedRevision: 3, newName: 'Plan (2).pdf' });
	expect(toasts.current?.text).toBe('Przywrócono jako Plan (2).pdf');
});

it('„Zastąp” wysyła numery wersji obu plików', async () => {
	api.trash.restoreEntry.mockResolvedValue({ entry: file('nowy', 8) });
	await changes.settle({ entry: file('stary', 3), occupant: file('nowy', 7) }, 'replace');
	const [request] = api.trash.restoreEntry.mock.calls[0];
	expect(request).toMatchObject({ entryId: 'stary', expectedRevision: 3, replaceEntryId: 'nowy', replaceExpectedRevision: 7 });
	expect(request.newName).toBeUndefined();
	expect(toasts.current?.text).toBe('Zastąpiono plik');
});

it('usuwanie na zawsze nie chowa pliku przed odpowiedzią', async () => {
	const response = Promise.withResolvers<unknown>();
	api.trash.bulkDeletePermanently.mockReturnValue(response.promise);
	const deleting = changes.deleteForever([file('a'), file('b')]);
	expect(names(changes.apply([file('a'), file('b')]))).toEqual(['a', 'b']);
	response.resolve(await answer({ b: 'REVISION_CONFLICT' })({ items: [{ entryId: 'a' }, { entryId: 'b' }] }));
	await deleting;
	expect(toasts.current?.text).toBe(`Usunięto 1 z 2. ${CONFLICT}`);
});
