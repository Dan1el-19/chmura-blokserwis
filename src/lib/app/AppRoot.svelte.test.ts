import type { QueryClient } from '@tanstack/svelte-query';
import { beforeEach, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import AppRootTestShell from './AppRootTestShell.svelte';

const fixture = vi.hoisted(() => ({
	listener: () => {},
	loadClerk: vi.fn(),
	replaceState: vi.fn(),
	page: { url: new URL('http://localhost/') },
	clerk: {
		user: null as { id: string } | null,
		session: null as object | null,
		client: { signIn: {} },
		signOut: vi.fn(),
		addListener: vi.fn()
	}
}));
vi.mock('$app/env/public', () => ({ PUBLIC_CLERK_PUBLISHABLE_KEY: 'pk_test_fixture' }));
vi.mock('$app/state', () => ({ page: fixture.page }));
vi.mock('$app/navigation', () => ({ replaceState: fixture.replaceState }));
vi.mock('#lib/api.js', () => ({ setSessionTokenProvider: vi.fn() }));
vi.mock('./auth/clerk.js', () => ({ loadClerk: fixture.loadClerk }));

function become(id: string, session: object = {}) {
	fixture.clerk.user = { id };
	fixture.clerk.session = { id: `session-${id}`, status: 'active', getToken: async () => 'token', ...session };
}

beforeEach(() => {
	vi.resetAllMocks();
	fixture.page.url = new URL('http://localhost/');
	fixture.clerk.user = fixture.clerk.session = null;
	fixture.loadClerk.mockResolvedValue(fixture.clerk);
	fixture.clerk.addListener.mockImplementation((listener) => {
		fixture.listener = listener;
		return () => {};
	});
});

it('bez sesji pokazuje logowanie, a nie treść', async () => {
	const screen = await render(AppRootTestShell, { onclient: vi.fn() });
	await expect.element(screen.getByRole('heading', { name: 'Zaloguj się' })).toBeVisible();
	await expect.element(screen.getByText('Pliki osoby')).not.toBeInTheDocument();
});

it('nieudany powrót z Google tłumaczy się raz i czyści adres', async () => {
	fixture.page.url = new URL('http://localhost/?logowanie=google&folder=a');
	const screen = await render(AppRootTestShell, { onclient: vi.fn() });
	await expect
		.element(screen.getByRole('alert'))
		.toHaveTextContent('Nie udało się zalogować przez Google. To konto może nie mieć dostępu do Chmury.');
	expect(fixture.replaceState.mock.calls[0][0]).toBe('/?folder=a');
});

it('dodatkowy krok konta ma treść i wyjście', async () => {
	become('alice', { status: 'pending', currentTask: { key: 'reset-password' } });
	const screen = await render(AppRootTestShell, { onclient: vi.fn() });
	await expect.element(screen.getByText('Zmień hasło, aby zakończyć logowanie.')).toBeVisible();
	await screen.getByRole('button', { name: 'Wyloguj' }).click();
	expect(fixture.clerk.signOut).toHaveBeenCalledTimes(1);
});

it('błąd wczytania logowania można ponowić', async () => {
	fixture.loadClerk.mockRejectedValue(new Error('Nie udało się wczytać logowania.'));
	const screen = await render(AppRootTestShell, { onclient: vi.fn() });
	await expect.element(screen.getByText('Nie udało się wczytać logowania.')).toBeVisible();
	await expect.element(screen.getByRole('button', { name: 'Spróbuj ponownie' })).toBeVisible();
});

it('zmiana konta usuwa pobrane dane poprzedniej osoby', async () => {
	become('alice');
	let client!: QueryClient;
	const screen = await render(AppRootTestShell, { onclient: (value) => (client = value) });
	await expect.element(screen.getByText('Pliki osoby alice')).toBeVisible();
	client.setQueryData(['cloud', 'alice'], 'umowa.pdf');
	become('bob');
	fixture.listener();
	expect(client.getQueryCache().getAll()).toEqual([]);
	await expect.element(screen.getByText('Pliki osoby bob')).toBeVisible();
	await expect.element(screen.getByText('Pliki osoby alice')).not.toBeInTheDocument();
});
