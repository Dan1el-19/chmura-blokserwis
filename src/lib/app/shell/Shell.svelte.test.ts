import { beforeEach, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { page as browserPage } from 'vitest/browser';
import ShellTestShell from './ShellTestShell.svelte';

const fixture = vi.hoisted(() => ({
	page: { url: new URL('http://localhost/') },
	listEntries: vi.fn(),
	getUploadLimits: vi.fn(),
	clerk: {
		user: { id: 'alice' },
		session: { id: 's1', status: 'active', getToken: async () => 'token' },
		signOut: vi.fn(),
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
	multipartUploads: {},
	storageSettings: { getUploadLimits: fixture.getUploadLimits },
	uploads: {},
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

it('w koszu i ustawieniach nie zaznacza plików', async () => {
	fixture.page.url = new URL('http://localhost/trash?pliki=prywatne');
	const screen = await render(ShellTestShell);
	await expect.element(screen.getByRole('link', { name: 'Kosz' })).toHaveAttribute('aria-current', 'page');
	expect(screen.container.querySelectorAll('[aria-current]')).toHaveLength(1);
	await screen.unmount();
	fixture.page.url = new URL('http://localhost/settings');
	const settings = await render(ShellTestShell);
	await expect.element(settings.getByRole('link', { name: 'Ustawienia' })).toHaveAttribute('aria-current', 'page');
	expect(settings.container.querySelectorAll('[aria-current]')).toHaveLength(1);
});

it('administracja jest w menu tylko administratora', async () => {
	const screen = await render(ShellTestShell);
	await expect.poll(() => fixture.getUploadLimits.mock.calls.length).toBe(1);
	await expect.element(screen.getByRole('link', { name: 'Ustawienia' })).toBeVisible();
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
