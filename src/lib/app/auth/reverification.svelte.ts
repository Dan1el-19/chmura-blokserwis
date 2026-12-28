import type { Clerk } from '@clerk/clerk-js';
import { TOO_MANY, type ClerkFailure } from './sign-in.svelte.js';

type Session = NonNullable<Clerk['session']>;
type Result = Awaited<ReturnType<Session['startVerification']>>;

export const SIGN_IN_AGAIN = 'Tego konta nie da się tu potwierdzić. Wyloguj się i zaloguj ponownie, a potem wróć do pobierania.';

/** The signed-in person proves once more who they are. The session stays the same; only its next tokens say it. */
export class Reverification {
	/** Clerk has said how this account can confirm. */
	ready = $state(false);
	password = $state(false);
	passkey = $state(false);
	error = $state('');
	busy = $state(false);

	#session: Session;
	#done: () => void;

	constructor(session: Session, done: () => void) {
		this.#session = session;
		this.#done = done;
	}

	start(): Promise<void> {
		return this.#run(async () => {
			const { supportedFirstFactors } = await this.#session.startVerification({ level: 'first_factor' });
			const can = (strategy: string) => supportedFirstFactors?.some((factor) => factor.strategy === strategy) ?? false;
			this.password = can('password');
			this.passkey = can('passkey');
			this.ready = true;
		});
	}

	submitPassword(password: string): Promise<void> {
		return this.#run(async () =>
			this.#finish(await this.#session.attemptFirstFactorVerification({ strategy: 'password', password }))
		);
	}

	usePasskey(): Promise<void> {
		return this.#run(async () => this.#finish(await this.#session.verifyWithPasskey()));
	}

	async #finish({ status }: Result): Promise<void> {
		if (status !== 'complete') {
			this.error = SIGN_IN_AGAIN;
			return;
		}
		// The token kept in memory still says how old the previous sign-in was.
		await this.#session.getToken({ skipCache: true });
		this.#done();
	}

	async #run(attempt: () => Promise<void>): Promise<void> {
		if (this.busy) return;
		this.busy = true;
		this.error = '';
		try {
			await attempt();
		} catch (error) {
			this.error = this.#describe(error as ClerkFailure | null);
		} finally {
			this.busy = false;
		}
	}

	#describe(failure: ClerkFailure | null): string {
		const code = failure?.errors?.[0]?.code ?? failure?.code ?? '';
		if (code === 'passkey_retrieval_cancelled') return '';
		if (code === 'form_password_incorrect') return 'Hasło jest nieprawidłowe.';
		return TOO_MANY[code] ?? 'Nie udało się potwierdzić. Sprawdź połączenie i spróbuj ponownie.';
	}
}
