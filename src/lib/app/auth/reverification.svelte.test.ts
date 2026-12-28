import type { Clerk } from '@clerk/clerk-js';
import { beforeEach, expect, it, vi } from 'vitest';
import { Reverification } from './reverification.svelte.js';

type Session = NonNullable<Clerk['session']>;

const session = {
	startVerification: vi.fn(),
	attemptFirstFactorVerification: vi.fn(),
	verifyWithPasskey: vi.fn(),
	getToken: vi.fn()
};
const done = vi.fn();
const waiting = (...strategies: string[]) => ({
	status: 'needs_first_factor',
	supportedFirstFactors: strategies.map((strategy) => ({ strategy }))
});
const clerkError = (code: string) => ({ errors: [{ code }] });

let flow: Reverification;
beforeEach(() => {
	vi.resetAllMocks();
	session.startVerification.mockResolvedValue(waiting('password', 'passkey'));
	flow = new Reverification(session as unknown as Session, done);
});

it('pyta Clerk, czym ta osoba może się potwierdzić', async () => {
	expect(flow.ready).toBe(false);
	await flow.start();
	expect(session.startVerification).toHaveBeenCalledWith({ level: 'first_factor' });
	expect([flow.ready, flow.password, flow.passkey]).toEqual([true, true, true]);

	session.startVerification.mockResolvedValue(waiting('phone_code'));
	await flow.start();
	expect([flow.ready, flow.password, flow.passkey]).toEqual([true, false, false]);
});

it('po haśle odświeża token, zanim pozwoli iść dalej', async () => {
	const order: string[] = [];
	session.attemptFirstFactorVerification.mockResolvedValue({ status: 'complete' });
	session.getToken.mockImplementation(async () => order.push('token'));
	done.mockImplementation(() => order.push('dalej'));
	await flow.start();
	await flow.submitPassword('dobre');
	expect(session.attemptFirstFactorVerification).toHaveBeenCalledWith({ strategy: 'password', password: 'dobre' });
	expect(session.getToken).toHaveBeenCalledWith({ skipCache: true });
	expect(order).toEqual(['token', 'dalej']);
});

it('klucz dostępu potwierdza tak samo', async () => {
	session.verifyWithPasskey.mockResolvedValue({ status: 'complete' });
	await flow.start();
	await flow.usePasskey();
	expect(done).toHaveBeenCalledTimes(1);
});

it.each([
	['form_password_incorrect', 'Hasło jest nieprawidłowe.'],
	['user_locked', 'Konto jest zablokowane po wielu nieudanych próbach. Spróbuj ponownie za godzinę.'],
	['too_many_requests', 'Za dużo prób. Odczekaj chwilę i spróbuj ponownie.'],
	['cos_innego', 'Nie udało się potwierdzić. Sprawdź połączenie i spróbuj ponownie.']
])('błąd %s zostawia okno i mówi, co się stało', async (code, text) => {
	session.attemptFirstFactorVerification.mockRejectedValue(clerkError(code));
	await flow.start();
	await flow.submitPassword('złe');
	expect([flow.error, flow.busy]).toEqual([text, false]);
	expect(done).not.toHaveBeenCalled();
});

it('zamknięte okno klucza dostępu to nie błąd', async () => {
	session.verifyWithPasskey.mockRejectedValue({ code: 'passkey_retrieval_cancelled' });
	await flow.start();
	await flow.usePasskey();
	expect(flow.error).toBe('');
	expect(done).not.toHaveBeenCalled();
});

it('niedokończone potwierdzenie nie puszcza dalej', async () => {
	session.attemptFirstFactorVerification.mockResolvedValue({ status: 'needs_second_factor' });
	await flow.start();
	await flow.submitPassword('dobre');
	expect(flow.error).toContain('Wyloguj się i zaloguj ponownie');
	expect(done).not.toHaveBeenCalled();
});
