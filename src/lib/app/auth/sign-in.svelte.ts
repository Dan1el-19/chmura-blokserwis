import type { Clerk } from '@clerk/clerk-js';

export type SignInStep = 'password' | 'code' | 'reset';

type SignInResource = NonNullable<Clerk['client']>['signIn'];
type SignInResult = Pick<SignInResource, 'status' | 'createdSessionId'>;
type CodeRequest = { strategy: 'email_code' | 'reset_password_email_code'; emailAddressId: string };
export type ClerkFailure = { code?: string; errors?: { code?: string; meta?: { paramName?: string } }[] };

const RESET_STRATEGY = 'reset_password_email_code';
const RESET_NOT_SENT = 'Nie udało się wysłać kodu na ten adres.';
const UNSUPPORTED_STEP = 'To konto wymaga kroku, którego Chmura nie obsługuje. Napisz do administratora.';
export const GOOGLE_FAILED =
	'Nie udało się zalogować przez Google. To konto może nie mieć dostępu do Chmury.';

/** What Clerk says about too many attempts, the same at signing in and at confirming it later. */
export const TOO_MANY: Record<string, string> = {
	user_locked: 'Konto jest zablokowane po wielu nieudanych próbach. Spróbuj ponownie za godzinę.',
	too_many_requests: 'Za dużo prób. Odczekaj chwilę i spróbuj ponownie.'
};

/** The path to open after signing in; anything outside this app becomes the home page. */
export function safeReturnPath(value: string | null): string {
	if (!value?.startsWith('/')) return '/';
	const home = 'https://chmura.invalid';
	const url = URL.parse(value, home);
	// `/.//host` stays on this origin while parsing, but its path would open another one.
	if (!url || url.origin !== home || url.pathname.startsWith('//')) return '/';
	if (url.pathname.startsWith('/logowanie/')) return '/';
	return url.pathname + url.search + url.hash;
}

export class SignInFlow {
	step = $state<SignInStep>('password');
	email = $state('');
	error = $state('');
	notice = $state('');
	busy = $state(false);

	#clerk: Clerk;
	#codeRequest: CodeRequest | undefined;

	constructor(clerk: Clerk) {
		this.#clerk = clerk;
	}

	async submitPassword(password: string): Promise<void> {
		if (!this.#hasEmail()) {
			this.error = 'Wpisz pełny adres e-mail.';
			return;
		}
		await this.#run(async () => {
			const result = await this.#signIn.create({
				strategy: 'password',
				identifier: this.email.trim(),
				password
			});
			if (result.status !== 'needs_client_trust') return this.#finish(result);

			const factor = result.supportedSecondFactors?.find((item) => item.strategy === 'email_code');
			if (!factor) return this.#fail(UNSUPPORTED_STEP);
			this.#codeRequest = { strategy: 'email_code', emailAddressId: factor.emailAddressId };
			await this.#sendCode();
			this.step = 'code';
		});
	}

	async startReset(): Promise<void> {
		if (!this.#hasEmail()) {
			this.error = 'Najpierw wpisz swój adres e-mail.';
			return;
		}
		await this.#run(
			async () => {
				const { supportedFirstFactors } = await this.#signIn.create({ identifier: this.email.trim() });
				const factor = supportedFirstFactors?.find((item) => item.strategy === RESET_STRATEGY);
				if (!factor) return this.#fail(RESET_NOT_SENT);
				this.#codeRequest = { strategy: RESET_STRATEGY, emailAddressId: factor.emailAddressId };
				await this.#sendCode();
				this.step = 'reset';
			},
			{ form_identifier_not_found: RESET_NOT_SENT }
		);
	}

	async submitCode(input: string, newPassword = ''): Promise<void> {
		const code = input.replace(/\s/g, '');
		if (!/^\d{6}$/.test(code)) {
			this.error = 'Kod ma 6 cyfr.';
			return;
		}
		if (this.step === 'reset' && newPassword.length < 8) {
			this.error = 'Hasło musi mieć co najmniej 8 znaków.';
			return;
		}
		await this.#run(async () =>
			this.#finish(
				this.step === 'reset'
					? await this.#signIn.attemptFirstFactor({ strategy: RESET_STRATEGY, code, password: newPassword })
					: await this.#signIn.attemptSecondFactor({ strategy: 'email_code', code })
			)
		);
	}

	async resendCode(): Promise<void> {
		await this.#run(async () => {
			await this.#sendCode();
			this.notice = 'Wysłaliśmy nowy kod.';
		});
	}

	async google(returnTo: string): Promise<void> {
		const path = safeReturnPath(returnTo);
		await this.#run(() =>
			this.#signIn.authenticateWithRedirect({
				strategy: 'oauth_google',
				redirectUrl: `/logowanie/google?powrot=${encodeURIComponent(path)}`,
				redirectUrlComplete: path
			})
		);
	}

	async passkey(): Promise<void> {
		// `discoverable` lets the browser offer saved keys without an e-mail address.
		await this.#run(async () =>
			this.#finish(await this.#signIn.authenticateWithPasskey({ flow: 'discoverable' }))
		);
	}

	back(): void {
		if (this.busy) return;
		this.step = 'password';
		this.error = '';
		this.notice = '';
	}

	get #signIn(): SignInResource {
		const signIn = this.#clerk.client?.signIn;
		if (!signIn) throw new Error('Clerk has no client.');
		return signIn;
	}

	#hasEmail(): boolean {
		return /^\S+@\S+\.\S+$/.test(this.email.trim());
	}

	async #sendCode(): Promise<void> {
		const request = this.#codeRequest;
		if (!request) throw new Error('No code was requested.');
		const { strategy, emailAddressId } = request;
		if (strategy === RESET_STRATEGY) await this.#signIn.prepareFirstFactor({ strategy, emailAddressId });
		else await this.#signIn.prepareSecondFactor({ strategy, emailAddressId });
	}

	async #finish(result: SignInResult): Promise<void> {
		if (result.status !== 'complete') return this.#fail(UNSUPPORTED_STEP);
		await this.#clerk.setActive({ session: result.createdSessionId });
	}

	#fail(message: string): void {
		this.error = message;
	}

	/** One attempt at a time; `texts` overrides messages for single Clerk codes. */
	async #run(attempt: () => Promise<void>, texts: Record<string, string> = {}): Promise<void> {
		if (this.busy) return;
		this.busy = true;
		this.error = '';
		this.notice = '';
		try {
			await attempt();
		} catch (error) {
			this.error = this.#describe(error as ClerkFailure | null, texts);
		} finally {
			this.busy = false;
		}
	}

	#describe(failure: ClerkFailure | null, texts: Record<string, string>): string {
		const first = failure?.errors?.[0];
		const code = first?.code ?? failure?.code ?? '';
		const text = texts[code] ?? TOO_MANY[code];
		if (text) return text;
		switch (code) {
			case 'passkey_retrieval_cancelled':
				return '';
			case 'form_identifier_not_found':
			case 'form_password_incorrect':
				return 'E-mail lub hasło jest nieprawidłowe.';
		}
		const field = first?.meta?.paramName;
		if (field === 'code') return 'Kod jest nieprawidłowy lub wygasł.';
		if (field === 'password' && this.step === 'reset') return 'To hasło jest za słabe. Użyj dłuższego.';
		if (code === 'form_password_pwned')
			return 'To hasło wyciekło z innego serwisu. Użyj „Nie pamiętam hasła”, żeby ustawić nowe.';
		return 'Nie udało się zalogować. Sprawdź połączenie i spróbuj ponownie.';
	}
}
