import type { Clerk } from '@clerk/clerk-js';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { safeReturnPath, SignInFlow } from './sign-in.svelte.js';

const signIn = {
	create: vi.fn(),
	prepareFirstFactor: vi.fn(),
	attemptFirstFactor: vi.fn(),
	prepareSecondFactor: vi.fn(),
	attemptSecondFactor: vi.fn(),
	authenticateWithPasskey: vi.fn(),
	authenticateWithRedirect: vi.fn()
};
const clerk = { client: { signIn }, setActive: vi.fn() };
const complete = { status: 'complete', createdSessionId: 's1' };
const newDevice = {
	status: 'needs_client_trust',
	supportedSecondFactors: [{ strategy: 'email_code', emailAddressId: 'e1' }]
};
const resettable = {
	status: 'needs_first_factor',
	supportedFirstFactors: [{ strategy: 'password' }, { strategy: 'reset_password_email_code', emailAddressId: 'e1' }]
};
const clerkError = (code: string, paramName?: string) => ({ errors: [{ code, meta: { paramName } }] });
const GENERIC = 'Nie udało się zalogować. Sprawdź połączenie i spróbuj ponownie.';

let flow: SignInFlow;
beforeEach(() => {
	vi.resetAllMocks();
	flow = new SignInFlow(clerk as unknown as Clerk);
	flow.email = 'anna@example.com';
});

describe('hasło', () => {
	it('złe hasło i nieznany e-mail wyglądają tak samo', async () => {
		for (const code of ['form_password_incorrect', 'form_identifier_not_found']) {
			signIn.create.mockRejectedValueOnce(clerkError(code));
			await flow.submitPassword('x');
			expect([flow.step, flow.error, flow.busy]).toEqual(['password', 'E-mail lub hasło jest nieprawidłowe.', false]);
		}
	});

	it('dobre hasło otwiera sesję', async () => {
		signIn.create.mockResolvedValue(complete);
		await flow.submitPassword('dobre');
		expect(signIn.create).toHaveBeenCalledWith({ strategy: 'password', identifier: 'anna@example.com', password: 'dobre' });
		expect(clerk.setActive).toHaveBeenCalledWith({ session: 's1' });
	});

	it('niepełny e-mail nie wychodzi do serwera', async () => {
		flow.email = 'anna';
		await flow.submitPassword('x');
		expect(flow.error).toBe('Wpisz pełny adres e-mail.');
		expect(signIn.create).not.toHaveBeenCalled();
	});

	it('nowe urządzenie wymaga kodu z e-maila', async () => {
		signIn.create.mockResolvedValue(newDevice);
		await flow.submitPassword('dobre');
		expect(signIn.prepareSecondFactor).toHaveBeenCalledWith({ strategy: 'email_code', emailAddressId: 'e1' });
		expect(flow.step).toBe('code');
		signIn.attemptSecondFactor.mockResolvedValue(complete);
		await flow.submitCode('123456');
		expect(signIn.attemptSecondFactor).toHaveBeenCalledWith({ strategy: 'email_code', code: '123456' });
		expect(clerk.setActive).toHaveBeenCalledWith({ session: 's1' });
	});

	it('druga próba w trakcie pierwszej nic nie wysyła', async () => {
		signIn.create.mockReturnValue(new Promise(() => {}));
		void flow.submitPassword('a');
		void flow.submitPassword('a');
		expect(signIn.create).toHaveBeenCalledTimes(1);
		expect(flow.busy).toBe(true);
	});
});

describe('kod i nowe hasło', () => {
	it('zmiana hasła wysyła kod razem z nowym hasłem', async () => {
		signIn.create.mockResolvedValue(resettable);
		await flow.startReset();
		expect(signIn.create).toHaveBeenCalledWith({ identifier: 'anna@example.com' });
		expect(signIn.prepareFirstFactor).toHaveBeenCalledWith({ strategy: 'reset_password_email_code', emailAddressId: 'e1' });
		expect(flow.step).toBe('reset');
		signIn.attemptFirstFactor.mockResolvedValue(complete);
		await flow.submitCode('123456', 'nowe-hasło');
		expect(signIn.attemptFirstFactor).toHaveBeenCalledWith({
			strategy: 'reset_password_email_code',
			code: '123456',
			password: 'nowe-hasło'
		});
		expect(clerk.setActive).toHaveBeenCalledWith({ session: 's1' });
	});

	it('niepełny kod zostaje na miejscu', async () => {
		signIn.create.mockResolvedValue(newDevice);
		await flow.submitPassword('dobre');
		await flow.submitCode('123');
		expect(flow.error).toBe('Kod ma 6 cyfr.');
		expect(signIn.attemptSecondFactor).not.toHaveBeenCalled();
	});

	it('nowy kod idzie na ten sam adres', async () => {
		signIn.create.mockResolvedValue(newDevice);
		await flow.submitPassword('dobre');
		await flow.resendCode();
		expect(signIn.prepareSecondFactor.mock.calls[1]).toEqual(signIn.prepareSecondFactor.mock.calls[0]);
		expect(flow.notice).toBe('Wysłaliśmy nowy kod.');
	});

	it('powrót zachowuje e-mail', async () => {
		signIn.create.mockResolvedValue(newDevice);
		await flow.submitPassword('dobre');
		flow.back();
		expect([flow.step, flow.email, flow.error]).toEqual(['password', 'anna@example.com', '']);
	});
});

describe('Google i klucz dostępu', () => {
	it('Google wraca na stronę Chmury', async () => {
		await flow.google('/personal?folder=a');
		expect(signIn.authenticateWithRedirect).toHaveBeenCalledWith({
			strategy: 'oauth_google',
			redirectUrl: '/logowanie/google?powrot=%2Fpersonal%3Ffolder%3Da',
			redirectUrlComplete: '/personal?folder=a'
		});
	});

	it('klucz dostępu działa bez wpisania e-maila', async () => {
		flow.email = '';
		signIn.authenticateWithPasskey.mockResolvedValue(complete);
		await flow.passkey();
		expect(signIn.authenticateWithPasskey).toHaveBeenCalledWith({ flow: 'discoverable' });
		expect(clerk.setActive).toHaveBeenCalledWith({ session: 's1' });
	});

	it('rezygnacja z klucza dostępu nie jest błędem', async () => {
		signIn.authenticateWithPasskey.mockRejectedValue(Object.assign(new Error(), { code: 'passkey_retrieval_cancelled' }));
		await flow.passkey();
		expect([flow.error, flow.busy]).toEqual(['', false]);
	});

	it('po zalogowaniu nie da się wyjść poza Chmurę', () => {
		expect(safeReturnPath('/personal?folder=a')).toBe('/personal?folder=a');
		for (const bad of [null, '', 'https://zly.pl', '//zly.pl', '/\\zly.pl', '/\t/zly.pl', '/.//zly.pl', '/x/..//zly.pl', '/logowanie/google'])
			expect(safeReturnPath(bad)).toBe('/');
	});
});

describe('komunikaty', () => {
	it.each([
		['user_locked', 'Konto jest zablokowane po wielu nieudanych próbach. Spróbuj ponownie za godzinę.'],
		['form_password_pwned', 'To hasło wyciekło z innego serwisu. Użyj „Nie pamiętam hasła”, żeby ustawić nowe.'],
		['too_many_requests', 'Za dużo prób. Odczekaj chwilę i spróbuj ponownie.'],
		['cokolwiek', GENERIC]
	])('hasło: %s', async (code, text) => {
		signIn.create.mockRejectedValue(clerkError(code, 'password'));
		await flow.submitPassword('x');
		expect(flow.error).toBe(text);
	});

	it('zerwane połączenie', async () => {
		signIn.create.mockRejectedValue(new TypeError('Failed to fetch'));
		await flow.submitPassword('x');
		expect(flow.error).toBe(GENERIC);
	});

	it('nieznany adres przy zmianie hasła', async () => {
		signIn.create.mockRejectedValue(clerkError('form_identifier_not_found', 'identifier'));
		await flow.startReset();
		expect([flow.step, flow.error]).toEqual(['password', 'Nie udało się wysłać kodu na ten adres.']);
	});

	it('zmiana hasła bez adresu', async () => {
		flow.email = '';
		await flow.startReset();
		expect(flow.error).toBe('Najpierw wpisz swój adres e-mail.');
	});

	it.each([
		[clerkError('form_code_incorrect', 'code'), 'Kod jest nieprawidłowy lub wygasł.'],
		[clerkError('form_password_pwned', 'password'), 'To hasło jest za słabe. Użyj dłuższego.']
	])('krok nowego hasła: %j', async (error, text) => {
		signIn.create.mockResolvedValue(resettable);
		await flow.startReset();
		signIn.attemptFirstFactor.mockRejectedValue(error);
		await flow.submitCode('123456', 'nowe-hasło');
		expect([flow.step, flow.error]).toEqual(['reset', text]);
	});

	it('nieobsługiwany krok odsyła do administratora', async () => {
		signIn.create.mockResolvedValue({ status: 'needs_second_factor' });
		await flow.submitPassword('x');
		expect(flow.error).toBe('To konto wymaga kroku, którego Chmura nie obsługuje. Napisz do administratora.');
		expect(clerk.setActive).not.toHaveBeenCalled();
	});
});
