import { timestampFromDate } from '@bufbuild/protobuf/wkt';
import { Code, ConnectError } from '@connectrpc/connect';
import { beforeEach, expect, it, vi } from 'vitest';
import { page as browser } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { homeNetwork } from '#lib/home-network.js';
import FilesTestShell from './FilesTestShell.svelte';

const fixture = vi.hoisted(() => ({
	page: { url: new URL('http://localhost/'), state: {} },
	listEntries: vi.fn(),
	searchEntries: vi.fn(),
	getEntry: vi.fn(),
	getSpaces: vi.fn(),
	getUploadLimits: vi.fn(),
	clerk: {
		user: { id: 'alice' },
		session: { id: 's1', status: 'active', getToken: async () => 'token' },
		addListener: () => () => {}
	}
}));
vi.mock('$app/env/public', () => ({ PUBLIC_CLERK_PUBLISHABLE_KEY: 'pk_test_fixture' }));
vi.mock('$app/state', () => ({ page: fixture.page }));
vi.mock('$app/navigation', () => ({ goto: vi.fn(), afterNavigate: vi.fn() }));
vi.mock('../auth/clerk.js', () => ({ loadClerk: async () => fixture.clerk }));
vi.mock('#lib/api.js', () => ({
	setSessionTokenProvider: vi.fn(),
	trash: {},
	shareLinks: { listSpaceShares: async () => ({ shares: [], nextPageToken: '' }) },
	multipartUploads: {},
	storageSettings: { getUploadLimits: fixture.getUploadLimits },
	uploads: {},
	identity: { getMe: async () => ({}) },
	catalog: { getSpaces: fixture.getSpaces, listEntries: fixture.listEntries, searchEntries: fixture.searchEntries, getEntry: fixture.getEntry }
}));

const modifiedAt = timestampFromDate(new Date(new Date().getFullYear() - 1, 11, 21, 12));
const folder = { id: 'f1', spaceId: 'main', name: 'Umowy', kind: 1, sizeBytes: 55_000_000n, modifiedAt };
const file = { id: 'p1', spaceId: 'main', name: 'Rzut parteru.dwg', kind: 2, sizeBytes: 5_400_000n, modifiedAt };
const list = (entries: object[], nextPageToken = '') => ({ entries, nextPageToken });
// Refused outright, so the test does not wait for automatic retries.
const refused = () => new ConnectError('', Code.PermissionDenied);

beforeEach(async () => {
	await browser.viewport(1280, 800);
	vi.resetAllMocks();
	localStorage.clear();
	fixture.page.url = new URL('http://localhost/');
	fixture.getSpaces.mockResolvedValue({ spaces: [{ id: 'main', kind: 1 }, { id: 'private', kind: 2 }] });
	fixture.listEntries.mockResolvedValue(list([folder, file]));
	fixture.getUploadLimits.mockResolvedValue({ canManage: false });
});

it('mówi, że Direct czeka w sieci domowej, tylko gdy nowe pliki naprawdę nią pójdą', async () => {
	const server = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => new Response());
	vi.spyOn(navigator.permissions, 'query').mockResolvedValue({ state: 'granted' } as PermissionStatus);
	const badge = (screen: { getByText: typeof browser.getByText }) => screen.getByText('Direct-Ready');
	const mode = (value: number) => localStorage.setItem('unisource-cloud:alice:upload-mode', String(value));
	fixture.getUploadLimits.mockResolvedValue({ canManage: true });

	// Direct chosen, but the home network never confirmed: nothing reaches for it, so the browser does not ask.
	mode(2);
	const unknown = await render(FilesTestShell, { view: 'shared' });
	await expect.element(unknown.getByText('Umowy')).toBeVisible();
	await expect.element(badge(unknown)).not.toBeInTheDocument();
	expect(server).not.toHaveBeenCalled();
	await unknown.unmount();

	await homeNetwork.connect({ origin: 'https://s3-lan.example', publicOrigin: 'https://s3.example' });
	const ready = await render(FilesTestShell, { view: 'shared' });
	await expect.element(badge(ready)).toBeVisible();
	homeNetwork.failed();
	await expect.element(badge(ready)).not.toBeInTheDocument();
	document.dispatchEvent(new Event('visibilitychange'));
	await expect.element(badge(ready)).toBeVisible();
	await ready.unmount();

	mode(0);
	const auto = await render(FilesTestShell, { view: 'shared' });
	await expect.element(auto.getByText('Umowy')).toBeVisible();
	await expect.element(badge(auto)).not.toBeInTheDocument();
	homeNetwork.failed();
	vi.restoreAllMocks();
});

it('pokazuje foldery i pliki, od ostatnio zmienionych', async () => {
	const screen = await render(FilesTestShell, { view: 'shared' });
	await expect.element(screen.getByRole('heading', { level: 1, name: 'Pliki wspólne' })).toBeVisible();
	await expect.element(screen.getByRole('heading', { level: 2, name: 'Foldery' })).toBeVisible();
	await expect.element(screen.getByRole('heading', { level: 2, name: 'Wcześniej' })).toBeVisible();
	const row = screen.getByRole('row', { name: 'Umowy' });
	await expect.element(row.getByRole('link', { name: 'Umowy' })).toHaveAttribute('href', '/?folder=f1');
	await expect.element(row).toMatchTextContent('55 MB');
	const fileRow = screen.getByRole('row', { name: 'Rzut parteru' });
	await expect.element(fileRow).toMatchTextContent('5,4 MB');
	await expect.element(fileRow).toMatchTextContent('21 gru');
	expect(fileRow.getByRole('link').elements()).toEqual([]);
	expect(fixture.listEntries.mock.calls[0][0]).toMatchObject({ spaceId: 'main', sortBy: 4, sortDirection: 2 });
});

it('w podfolderze prowadzi do folderów wyżej', async () => {
	fixture.page.url = new URL('http://localhost/personal?folder=f2');
	fixture.getEntry.mockImplementation(async ({ entryId }) => ({
		entry:
			entryId === 'f2'
				? { ...folder, id: 'f2', spaceId: 'private', name: 'Aneksy', parentId: 'f1' }
				: { ...folder, spaceId: 'private' }
	}));
	const screen = await render(FilesTestShell, { view: 'personal' });
	await expect.element(screen.getByRole('heading', { level: 1, name: 'Aneksy' })).toBeVisible();
	const hrefs = [...screen.container.querySelectorAll('nav[aria-label="Ścieżka"] a')].map((a) => a.getAttribute('href'));
	expect(hrefs).toEqual(['/personal', '/personal?folder=f1']);
	await expect.element(screen.getByRole('navigation', { name: 'Ścieżka' }).getByRole('link', { name: 'Umowy' })).toHaveAttribute('href', '/personal?folder=f1');
	expect(fixture.listEntries.mock.calls[0][0]).toMatchObject({ spaceId: 'private', parentId: 'f2' });
});

it('odróżnia pusty folder od pustej przestrzeni', async () => {
	fixture.listEntries.mockResolvedValue(list([]));
	const root = await render(FilesTestShell, { view: 'shared' });
	await expect.element(root.getByText('Nie ma tu jeszcze plików.')).toBeVisible();
	await root.unmount();

	fixture.page.url = new URL('http://localhost/?folder=f1');
	fixture.getEntry.mockResolvedValue({ entry: folder });
	const inside = await render(FilesTestShell, { view: 'shared' });
	await expect.element(inside.getByText('Ten folder jest pusty.')).toBeVisible();
});

it('błąd pierwszej strony można ponowić', async () => {
	fixture.listEntries.mockRejectedValueOnce(refused());
	const screen = await render(FilesTestShell, { view: 'shared' });
	await expect.element(screen.getByRole('alert')).toMatchTextContent('To konto nie ma dostępu do tego elementu.');
	await screen.getByRole('button', { name: 'Spróbuj ponownie' }).click();
	await expect.element(screen.getByText('Umowy')).toBeVisible();
	await expect.element(screen.getByRole('alert')).not.toBeInTheDocument();
});

it('błąd drugiej strony zostawia wczytane pliki i ponawia tylko tę stronę', async () => {
	fixture.listEntries.mockResolvedValueOnce(list([folder], 't2')).mockRejectedValueOnce(refused());
	const screen = await render(FilesTestShell, { view: 'shared' });
	await expect.element(screen.getByRole('alert')).toBeVisible();
	await expect.element(screen.getByText('Umowy')).toBeVisible();
	fixture.listEntries.mockClear();
	fixture.listEntries.mockResolvedValue(list([file]));
	await screen.getByRole('button', { name: 'Spróbuj ponownie' }).click();
	await expect.element(screen.getByText('Rzut parteru')).toBeVisible();
	await expect.element(screen.getByText('Umowy')).toBeVisible();
	// The pointer left by the previous test can rest on the folder, whose content then loads ahead.
	const opened = fixture.listEntries.mock.calls.filter(([request]) => !request.parentId);
	expect(opened.map(([request]) => request.pageToken)).toEqual(['t2']);
	await expect.element(screen.getByRole('button', { name: 'Pokaż więcej' })).not.toBeInTheDocument();
});

it('nieistniejący folder ma komunikat i drogę powrotu', async () => {
	fixture.page.url = new URL('http://localhost/?folder=nie-ma');
	fixture.getEntry.mockRejectedValue(new ConnectError('', Code.NotFound));
	fixture.listEntries.mockRejectedValue(new ConnectError('', Code.NotFound));
	const screen = await render(FilesTestShell, { view: 'shared' });
	await expect.element(screen.getByText('Nie znaleziono tego folderu.')).toBeVisible();
	await expect.element(screen.getByRole('link', { name: 'Pliki wspólne' })).toHaveAttribute('href', '/');
});

it('szukanie pokazuje wyniki z miejscem i osobny komunikat, gdy nic nie ma', async () => {
	fixture.page.url = new URL('http://localhost/?szukaj=rzut');
	fixture.searchEntries.mockResolvedValue({ results: [{ entry: file, path: [folder] }], nextPageToken: '' });
	const screen = await render(FilesTestShell, { view: 'shared' });
	await expect.element(screen.getByRole('row', { name: 'Rzut parteru' })).toMatchTextContent('Umowy');
	expect(fixture.searchEntries.mock.calls[0][0]).toMatchObject({ spaceId: 'main', query: 'rzut' });
	expect(fixture.searchEntries.mock.calls[0][0].parentId).toBeUndefined();
	expect(fixture.listEntries).not.toHaveBeenCalled();
	await screen.unmount();

	fixture.page.url = new URL('http://localhost/?szukaj=nic');
	fixture.searchEntries.mockResolvedValue({ results: [], nextPageToken: '' });
	const empty = await render(FilesTestShell, { view: 'shared' });
	await expect.element(empty.getByText('Nie ma tu takiego pliku. Wpisz krótszy fragment nazwy.')).toBeVisible();
});
