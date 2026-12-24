import { beforeEach, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { adminHref } from '../paths.js';
import AdminTestShell from './AdminTestShell.svelte';
import { CARDS } from './cards.js';

const fixture = vi.hoisted(() => ({
	getUploadLimits: vi.fn(),
	clerk: {
		user: { id: 'alice' },
		session: { id: 's1', status: 'active', getToken: async () => 'token' },
		addListener: () => () => {}
	}
}));
vi.mock('$app/env/public', () => ({ PUBLIC_CLERK_PUBLISHABLE_KEY: 'pk_test_fixture' }));
vi.mock('../auth/clerk.js', () => ({ loadClerk: async () => fixture.clerk }));
vi.mock('#lib/api.js', () => ({
	setSessionTokenProvider: vi.fn(),
	catalog: {},
	identity: {},
	trash: {},
	shareLinks: {},
	multipartUploads: {},
	uploads: {},
	storageSettings: { getUploadLimits: fixture.getUploadLimits }
}));

beforeEach(() => {
	vi.restoreAllMocks();
	fixture.getUploadLimits.mockResolvedValue({ canManage: true });
});

it('każda karta ma własny adres i opis', () => {
	expect(new Set(CARDS.map(({ id }) => id)).size).toBe(CARDS.length);
	expect(new Set(CARDS.map(({ name }) => name)).size).toBe(CARDS.length);
	for (const { id, name, about } of CARDS) {
		expect(id).toMatch(/^[a-z][a-z0-9-]*$/);
		expect(name.trim()).not.toBe('');
		expect(about.trim()).not.toBe('');
	}
});

it('lista prowadzi do każdej karty', async () => {
	const screen = await render(AdminTestShell);
	for (const { id, name, about } of CARDS)
		await expect.element(screen.getByRole('link', { name: `${name} ${about}` })).toHaveAttribute('href', adminHref(id));
});

it.each(CARDS)('karta „$name” wczytuje się tylko administratorowi', async (card) => {
	const load = vi.spyOn(card, 'load').mockReturnValue(new Promise(() => {}));
	fixture.getUploadLimits.mockResolvedValue({ canManage: false });
	const screen = await render(AdminTestShell, { card: card.id });
	await expect.element(screen.getByText('Ta strona jest tylko dla administratora.')).toBeVisible();
	await expect.element(screen.getByRole('link', { name: 'Przejdź do plików' })).toHaveAttribute('href', '/');
	expect(load).not.toHaveBeenCalled();
	await screen.unmount();

	fixture.getUploadLimits.mockResolvedValue({ canManage: true });
	await render(AdminTestShell, { card: card.id });
	await expect.poll(() => load.mock.calls.length).toBe(1);
});

it('nieznany adres prowadzi do listy kart', async () => {
	const screen = await render(AdminTestShell, { card: 'nie-ma' });
	await expect.element(screen.getByRole('link', { name: 'Zobacz wszystkie' })).toHaveAttribute('href', '/admin');
});

it('gdy karta się nie wczyta, mówi o tym', async () => {
	vi.spyOn(CARDS[0], 'load').mockRejectedValue(new TypeError('Failed to fetch dynamically imported module'));
	const screen = await render(AdminTestShell, { card: CARDS[0].id });
	await expect.element(screen.getByRole('button', { name: 'Spróbuj ponownie' })).toBeVisible();
});
