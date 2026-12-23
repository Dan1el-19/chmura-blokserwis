import { beforeEach, expect, it, vi } from 'vitest';
import { AppSession, type Account } from './session.svelte.js';

const fixture = vi.hoisted(() => ({
	listener: () => {},
	unsubscribe: vi.fn(),
	setSessionTokenProvider: vi.fn(),
	loadClerk: vi.fn(),
	clerk: {
		user: null as { id: string; organizationMemberships?: object[] } | null,
		session: null as object | null,
		signOut: vi.fn(),
		setActive: vi.fn(),
		addListener: vi.fn()
	}
}));
vi.mock('$app/env/public', () => ({ PUBLIC_CLERK_PUBLISHABLE_KEY: 'pk_test_fixture' }));
vi.mock('#lib/api.js', () => ({ setSessionTokenProvider: fixture.setSessionTokenProvider }));
vi.mock('./clerk.js', () => ({ loadClerk: fixture.loadClerk }));

function become(id: string, session: object = {}) {
	fixture.clerk.user = { id };
	fixture.clerk.session = { id: `session-${id}`, status: 'active', getToken: async () => `token-${id}`, ...session };
}
const alice = { userId: 'alice', sessionId: 'session-alice' };

beforeEach(() => {
	vi.resetAllMocks();
	fixture.loadClerk.mockResolvedValue(fixture.clerk);
	fixture.clerk.addListener.mockImplementation((listener) => {
		fixture.listener = listener;
		return fixture.unsubscribe;
	});
	become('alice');
});

it('zmiana osoby czyści dane, zanim nowe konto będzie widoczne', async () => {
	const seen: (Account | null)[] = [];
	const session: AppSession = new AppSession(() => seen.push(session.account));
	await session.start();
	await expect.poll(() => session.account?.userId).toBe('alice');
	seen.length = 0;
	become('bob');
	fixture.listener();
	expect(session.account).toBeNull();
	expect(session.status).toBe('loading');
	expect(seen).toEqual([null]);
	await expect.poll(() => session.account).toEqual({ userId: 'bob', sessionId: 'session-bob' });
});

it('spóźniony token poprzedniej osoby nie przywraca jej konta', async () => {
	let finish!: (token: string) => void;
	become('alice', { getToken: () => new Promise<string>((resolve) => (finish = resolve)) });
	const session = new AppSession(() => {});
	await session.start();
	become('bob');
	fixture.listener();
	await expect.poll(() => session.account?.userId).toBe('bob');
	finish('token-alice');
	await new Promise((resolve) => setTimeout(resolve));
	expect(session.account?.userId).toBe('bob');
});

it('powtórzone zdarzenie tej samej sesji niczego nie czyści', async () => {
	const onAccountChange = vi.fn();
	const session = new AppSession(onAccountChange);
	await session.start();
	await expect.poll(() => session.account).toEqual(alice);
	const calls = onAccountChange.mock.calls.length;
	fixture.listener();
	expect(onAccountChange).toHaveBeenCalledTimes(calls);
	expect(session.account).toEqual(alice);
	expect(session.status).toBe('signed-in');
});

it('sesja wymagająca kroku pokazuje jego treść', async () => {
	become('alice', { status: 'pending', currentTask: { key: 'setup-mfa' } });
	const session = new AppSession(() => {});
	await session.start();
	expect(session.status).toBe('pending');
	expect(session.message).toBe('Dokończ konfigurację weryfikacji dwuetapowej.');
	expect(session.account).toBeNull();
});

it('nieudane wczytanie skryptu daje błąd', async () => {
	fixture.loadClerk.mockRejectedValue(new Error('Nie udało się wczytać logowania.'));
	const session = new AppSession(() => {});
	await session.start();
	expect([session.status, session.message]).toEqual(['error', 'Nie udało się wczytać logowania.']);
});

it('ponowny start nic nie zmienia, a zamknięcie odcina sesję', async () => {
	const session = new AppSession(() => {});
	await Promise.all([session.start(), session.start()]);
	expect(fixture.loadClerk).toHaveBeenCalledTimes(1);
	await expect.poll(() => session.account).toEqual(alice);
	session.dispose();
	expect(fixture.unsubscribe).toHaveBeenCalledTimes(1);
	expect(await fixture.setSessionTokenProvider.mock.lastCall![0]()).toBeNull();
	become('bob');
	fixture.listener();
	expect(session.account?.userId).not.toBe('bob');
});

it('wybór organizacji zostawia tę samą osobę zalogowaną', async () => {
	become('alice');
	fixture.clerk.user = { id: 'alice', organizationMemberships: [{ organization: { id: 'org-1', name: 'Firma A' } }] };
	const session = new AppSession(() => {});
	await session.start();
	await expect.poll(() => session.account?.userId).toBe('alice');
	expect(session.organizations).toEqual([{ id: 'org-1', name: 'Firma A' }]);
	const { account } = session;
	await session.selectOrganization('org-1');
	expect(fixture.clerk.setActive).toHaveBeenCalledWith({ organization: 'org-1' });
	expect(session.account).toBe(account);
});
