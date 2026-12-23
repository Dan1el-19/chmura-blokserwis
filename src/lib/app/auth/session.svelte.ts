import type { Clerk } from '@clerk/clerk-js';
import { createContext } from 'svelte';
import { PUBLIC_CLERK_PUBLISHABLE_KEY } from '$app/env/public';
import { setSessionTokenProvider } from '#lib/api.js';
import { getClerkPendingSessionMessage, resolveClerkAuthState } from '#lib/clerk-auth-state.js';
import { loadClerk } from './clerk.js';

export type SessionStatus = 'loading' | 'signed-out' | 'pending' | 'signed-in' | 'error';
export type Account = { userId: string; sessionId: string };

function errorMessage(error: unknown): string {
	return error instanceof Error ? error.message : 'Nie udało się połączyć z serwisem logowania.';
}

export class AppSession {
	status = $state<SessionStatus>('loading');
	account = $state.raw<Account | null>(null);
	message = $state('');
	clerk = $state.raw<Clerk | null>(null);

	#onAccountChange: () => void;
	#started: Promise<void> | undefined;
	#unsubscribe: (() => void) | undefined;
	#disposed = false;
	/** Grows with every Clerk event, so a late token check cannot overwrite a newer state. */
	#revision = 0;

	constructor(onAccountChange: () => void) {
		this.#onAccountChange = onAccountChange;
	}

	start(): Promise<void> {
		this.#started ??= this.#start();
		return this.#started;
	}

	async signOut(): Promise<void> {
		try {
			await this.clerk?.signOut();
		} catch (error) {
			this.message = errorMessage(error);
		}
	}

	/** Organizations the person belongs to; quotes work in one of them only. */
	get organizations(): { id: string; name: string }[] {
		return (this.clerk?.user?.organizationMemberships ?? []).map(({ organization: { id, name } }) => ({ id, name }));
	}

	/** The session stays the same, so nothing open is lost; only the next tokens name the organization. */
	async selectOrganization(organization: string): Promise<void> {
		await this.clerk?.setActive({ organization });
	}

	dispose(): void {
		this.#disposed = true;
		this.#revision++;
		this.#unsubscribe?.();
		setSessionTokenProvider(async () => null);
	}

	async #start(): Promise<void> {
		if (!PUBLIC_CLERK_PUBLISHABLE_KEY) {
			this.#clear('error', 'Logowanie nie jest skonfigurowane. Napisz do administratora.');
			return;
		}
		try {
			const clerk = await loadClerk(PUBLIC_CLERK_PUBLISHABLE_KEY);
			if (this.#disposed) return;
			this.clerk = clerk;
			setSessionTokenProvider(async (options) => (await clerk.session?.getToken(options)) ?? null);
			const sync = () => void this.#sync(clerk);
			this.#unsubscribe = clerk.addListener(sync);
			sync();
		} catch (error) {
			if (!this.#disposed) this.#clear('error', errorMessage(error));
		}
	}

	/** Drops the account first: nothing of the previous person may outlive this call. */
	#clear(status: SessionStatus, message = ''): void {
		this.account = null;
		this.status = status;
		this.message = message;
		this.#onAccountChange();
	}

	async #sync(clerk: Clerk): Promise<void> {
		if (this.#disposed) return;
		const revision = ++this.#revision;
		const user = clerk.user ?? null;
		const session = clerk.session ?? null;

		if (session && user && session.status === 'pending') {
			this.#clear('pending', getClerkPendingSessionMessage(session.currentTask?.key));
			return;
		}
		if (!session || !user || session.status !== 'active') {
			this.#clear('signed-out');
			return;
		}
		if (this.account?.userId === user.id && this.account.sessionId === session.id) {
			this.message = '';
			return;
		}

		this.#clear('loading');
		const account = { userId: user.id, sessionId: session.id };
		const result = await resolveClerkAuthState(
			account,
			session,
			() =>
				this.#revision === revision &&
				clerk.session?.id === account.sessionId &&
				clerk.session.status === 'active' &&
				clerk.user?.id === account.userId
		);
		if (!result) return;
		if (result.status === 'signed-in') {
			this.account = result.user;
			this.status = 'signed-in';
		} else {
			this.#clear(result.status, result.error ?? '');
		}
	}
}

export const [getAppSession, setAppSession] = createContext<AppSession>();

/** For content below `AppRoot`, which is rebuilt for every account. */
export function getAccount(): Account {
	const { account } = getAppSession();
	if (!account) throw new Error('No one is signed in.');
	return account;
}
