import { expect, it, vi } from 'vitest';
import { loadClerk } from './clerk.js';
import { AppSession } from './session.svelte.js';

vi.mock('$app/env/public', () => ({ PUBLIC_CLERK_PUBLISHABLE_KEY: '' }));
vi.mock('#lib/api.js', () => ({ setSessionTokenProvider: vi.fn() }));
vi.mock('./clerk.js', () => ({ loadClerk: vi.fn() }));

it('brak klucza Clerk daje błąd zamiast wiecznego wczytywania', async () => {
	const session = new AppSession(() => {});
	await session.start();
	expect(session.status).toBe('error');
	expect(session.message).not.toBe('');
	expect(loadClerk).not.toHaveBeenCalled();
});
