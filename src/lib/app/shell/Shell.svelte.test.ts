import { beforeEach, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { page as browserPage } from 'vitest/browser';
import type { Transfers } from '../data/transfers.svelte.js';
import ShellTestShell from './ShellTestShell.svelte';

const fixture = vi.hoisted(() => ({
	page: { url: new URL('http://localhost/') },
	listEntries: vi.fn(),
	getUploadLimits: vi.fn(),
	uploads: { createUpload: vi.fn(), completeUpload: vi.fn(), cancelUpload: vi.fn() },
	uploadToTarget: vi.fn(),
	transfers: undefined as Transfers | undefined,
	clerk: {
		user: { id: 'alice' },
		session: { id: 's1', status: 'active', getToken: async () => 'token' },
		signOut: vi.fn(),
		addListener: () => () => {}
	}
}));
vi.mock('#lib/upload.js', async (original) => ({
	...(await original<typeof import('#lib/upload.js')>()),
	calculateMd5Base64: async () => 'md5',
	uploadToTarget: fixture.uploadToTarget
}));
vi.mock('../data/transfers.svelte.js', async (original) => {
	const real = await original<typeof import('../data/transfers.svelte.js')>();
	return { ...real, setTransfers: (transfers: Transfers) => real.setTransfers((fixture.transfers = transfers)) };
});
vi.mock('$app/env/public', () => ({ PUBLIC_CLERK_PUBLISHABLE_KEY: 'pk_test_fixture' }));
vi.mock('$app/state', () => ({ page: fixture.page }));
vi.mock('$app/navigation', () => ({ goto: vi.fn(), afterNavigate: vi.fn() }));
vi.mock('../auth/clerk.js', () => ({ loadClerk: async () => fixture.clerk }));
vi.mock('#lib/api.js', () => ({
	setSessionTokenProvider: vi.fn(),
	trash: {},
	multipartUploads: {},
	storageSettings: { getUploadLimits: fixture.getUploadLimits },
	uploads: fixture.uploads,
	identity: { getMe: async () => ({}) },
	catalog: {
		getSpaces: async () => ({ spaces: [{ id: 'main', kind: 1 }, { id: 'private', kind: 2 }] }),
		listEntries: fixture.listEntries
	}
}));

beforeEach(async () => {
	vi.clearAllMocks();
	localStorage.clear();
	await browserPage.viewport(1440, 900);
	fixture.page.url = new URL('http://localhost/');
	fixture.clerk.signOut.mockResolvedValue(undefined);
	fixture.getUploadLimits.mockResolvedValue({ canManage: false });
	fixture.listEntries.mockResolvedValue({
		entries: [
			{ id: 'f1', name: 'Umowy', kind: 1 },
			{ id: 'p1', name: 'plik.pdf', kind: 2 }
		],
		nextPageToken: ''
	});
});

it('prowadzi tylko do działających widoków i zaznacza bieżący', async () => {
	fixture.page.url = new URL('http://localhost/personal');
	const screen = await render(ShellTestShell);
	const nav = screen.getByRole('navigation', { name: 'Główna nawigacja' });
	await expect.element(nav.getByRole('link', { name: 'Pliki prywatne' })).toHaveAttribute('aria-current', 'page');
	expect(nav.getByRole('link').elements().map((link) => [link.textContent!.trim(), link.getAttribute('href')])).toEqual([
		['Pliki wspólne', '/'],
		['Pliki prywatne', '/personal'],
		['Kosz', '/trash']
	]);
	expect(nav.getByRole('link', { name: 'Pliki wspólne' }).element().hasAttribute('aria-current')).toBe(false);
});

it('w koszu nie zaznacza plików', async () => {
	fixture.page.url = new URL('http://localhost/trash?pliki=prywatne');
	const screen = await render(ShellTestShell);
	await expect.element(screen.getByRole('link', { name: 'Kosz' })).toHaveAttribute('aria-current', 'page');
	expect(screen.container.querySelectorAll('[aria-current]')).toHaveLength(1);
});

it('administracja jest w menu tylko administratora', async () => {
	const screen = await render(ShellTestShell);
	await expect.poll(() => fixture.getUploadLimits.mock.calls.length).toBe(1);
	await expect.element(screen.getByRole('button', { name: 'Wyloguj' })).toBeVisible();
	await expect.element(screen.getByRole('link', { name: 'Administracja' })).not.toBeInTheDocument();
	await screen.unmount();

	fixture.getUploadLimits.mockResolvedValue({ canManage: true });
	fixture.page.url = new URL('http://localhost/admin/magazyn');
	const admin = await render(ShellTestShell);
	await expect.element(admin.getByRole('link', { name: 'Administracja' })).toHaveAttribute('aria-current', 'true');
	expect(admin.container.querySelectorAll('[aria-current]')).toHaveLength(1);
});

it('na telefonie szuka się tylko w plikach', async () => {
	await browserPage.viewport(390, 800);
	const screen = await render(ShellTestShell);
	await expect.element(screen.getByRole('button', { name: 'Szukaj' })).toBeVisible();
	await screen.unmount();
	fixture.page.url = new URL('http://localhost/trash');
	const trash = await render(ShellTestShell);
	await expect.element(trash.getByRole('button', { name: 'Otwórz menu' })).toBeVisible();
	await expect.element(trash.getByRole('button', { name: 'Szukaj' })).not.toBeInTheDocument();
});

it('pokazuje foldery najwyższego poziomu bieżącej przestrzeni i pamięta zwinięcie', async () => {
	fixture.page.url = new URL('http://localhost/personal?folder=f1');
	const screen = await render(ShellTestShell);
	const folders = screen.getByRole('navigation', { name: 'Foldery' });
	await expect.element(folders.getByRole('link', { name: 'Umowy' })).toHaveAttribute('href', '/personal?folder=f1');
	await expect.element(folders.getByRole('link', { name: 'Umowy' })).toHaveAttribute('aria-current', 'page');
	await expect.element(folders.getByText('plik.pdf')).not.toBeInTheDocument();
	expect(fixture.listEntries.mock.calls[0][0]).toMatchObject({ spaceId: 'private', sortBy: 1, sortDirection: 1 });

	await screen.getByRole('button', { name: 'Foldery' }).click();
	await expect.element(folders).not.toBeInTheDocument();
	await screen.unmount();
	const again = await render(ShellTestShell);
	await expect.element(again.getByRole('button', { name: 'Foldery' })).toHaveAttribute('aria-expanded', 'false');
});

it('wylogowuje i mówi, gdy się nie uda', async () => {
	fixture.clerk.signOut.mockRejectedValue(new Error('Brak połączenia.'));
	const screen = await render(ShellTestShell);
	await screen.getByRole('button', { name: 'Wyloguj' }).click();
	expect(fixture.clerk.signOut).toHaveBeenCalledTimes(1);
	await expect.element(screen.getByRole('alert')).toHaveTextContent('Brak połączenia.');
});

it('pierwszy odnośnik prowadzi do treści', async () => {
	const screen = await render(ShellTestShell);
	await expect.element(screen.getByRole('main')).toBeVisible();
	const first = screen.container.querySelector('a')!;
	expect(first.textContent!.trim()).toBe('Przejdź do treści');
	expect(first.getAttribute('href')).toBe(`#${screen.getByRole('main').element().id}`);
});

it('przy wysyłaniu podaje prędkość i mówi, gdy plik idzie siecią domową', async () => {
	let progress!: (loaded: number, total: number, atHome: boolean) => void;
	fixture.listEntries.mockResolvedValue({ entries: [], nextPageToken: '' });
	fixture.getUploadLimits.mockResolvedValue({ maxUploadBytes: 100_000_000n });
	fixture.uploads.createUpload.mockResolvedValue({
		session: { id: 'u1', state: 1, attemptId: 'a1' },
		target: { url: 'https://upload.example', headers: {} }
	});
	fixture.uploads.cancelUpload.mockResolvedValue({});
	fixture.uploadToTarget.mockImplementation((_file, _url, _headers, { onProgress }) => {
		progress = onProgress;
		return new Promise(() => {});
	});
	const screen = await render(ShellTestShell);
	await expect.element(screen.getByRole('main')).toBeVisible();
	const file = new File([new Uint8Array(40_000_000)], 'Rzut parteru.dwg');
	await fixture.transfers!.add([file], { spaceId: 'main', folderId: '', label: 'Pliki wspólne' });
	await vi.waitFor(() => expect(fixture.uploadToTarget).toHaveBeenCalled());
	progress(18_000_000, 40_000_000, true);
	const card = screen.getByRole('button', { name: /^Przesyłanie/ });
	await expect.element(card).toMatchTextContent(/45%.*MB\/s.*Direct/);
	await card.click();
	const row = screen.getByRole('dialog').getByRole('listitem');
	await expect.element(row).toMatchTextContent(/Przesyłam, 45%, .*MB\/s.*Direct/);
	// The same file through the tunnel loses the badge.
	progress(20_000_000, 40_000_000, false);
	await expect.element(row).toMatchTextContent(/Przesyłam, 50%, .*MB\/s/);
	await expect.element(row).not.toMatchTextContent('Direct');
	await screen.unmount();
});
