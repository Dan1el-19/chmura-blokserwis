import { createSubscriber } from 'svelte/reactivity';
import type { HomeNetworkRoute } from './gen/unisourcecfl/storage/v1/storage_pb.js';

type Route = Pick<HomeNetworkRoute, 'origin' | 'publicOrigin'>;

const STORED = 'unisource-cloud:home-network';
const PROBE_MS = 2_000;
/** The browser may first ask the person, and the check waits for the answer. */
const ASK_MS = 60_000;
/** Files are waiting to be sent, so they do not wait long for the answer. */
const ASK_BEFORE_SENDING_MS = 15_000;
const FRESH_MS = 30_000;
/** One broken request must not send the rest of a large file through the tunnel. */
const RETURN_MS = 10_000;

/**
 * The server with RustFS inside the home network, reached without the tunnel. The way is kept in this browser only after
 * a check that the person started, because browsers ask for consent to reach the local network.
 */
export class HomeNetwork {
	#reached?: { route: Route; at: number };
	/** Consent for one visit still reads as `prompt`, so a request that got through counts as consent in this page. */
	#allowed = false;
	#asked = false;
	#changed?: () => void;
	#return?: ReturnType<typeof setTimeout>;
	#subscribe = createSubscriber((update) => {
		this.#changed = update;
		return () => (this.#changed = undefined);
	});

	/** Whether the last check reached the server; components that read it follow the changes. */
	get ready(): boolean {
		this.#subscribe();
		return this.#reached !== undefined;
	}

	/** Asks for consent when needed, so call it only for something the person has just clicked. */
	async connect(route: Route): Promise<boolean> {
		const reached = await this.#probe(route, ASK_MS);
		if (reached) remember(route);
		return reached;
	}

	/** Before files chosen by the person are sent to this server. Asks at most once in a page, so it does not get in the way outside home. */
	async enter(route: Route | undefined): Promise<boolean> {
		if (await this.check()) return true;
		if (!route || this.#asked) return false;
		const consent = await localNetworkConsent();
		// With consent the check above was enough, unless this browser has never looked for the server.
		if (consent === 'denied' || (consent !== 'prompt' && stored())) return false;
		this.#asked = true;
		const reached = await this.#probe(route, consent === 'granted' ? PROBE_MS : ASK_BEFORE_SENDING_MS);
		if (reached) remember(route);
		return reached;
	}

	/** Never asks: without an earlier `connect` or with consent taken back the answer is no. */
	async check(): Promise<boolean> {
		const route = stored();
		if (!route) return false;
		if (this.#reached && Date.now() - this.#reached.at < FRESH_MS) return true;
		const consent = await localNetworkConsent();
		if (consent === 'denied' || (consent === 'prompt' && !this.#allowed)) {
			this.#set(undefined);
			return false;
		}
		return this.#probe(route, PROBE_MS);
	}

	/** The same address through the home network after a successful check; an address of another store stays as it is. */
	address(url: string): string {
		const route = this.#reached?.route;
		if (!route) return url;
		const target = new URL(url);
		return target.origin === route.publicOrigin ? route.origin + target.pathname + target.search : url;
	}

	/** An answer to an upload says as much as a check, which could wait too long while parts hold every connection. */
	worked(): void {
		if (this.#reached) this.#reached.at = Date.now();
	}

	/** From now on everything go through the tunnel, until the next check, which also comes by itself a moment later. */
	failed(): void {
		this.#set(undefined);
		clearTimeout(this.#return);
		this.#return = setTimeout(() => void this.check(), RETURN_MS);
	}

	#set(reached: { route: Route; at: number } | undefined): void {
		this.#reached = reached;
		this.#changed?.();
	}

	async #probe(route: Route, timeout: number): Promise<boolean> {
		const ok = await fetch(`${route.origin}/health`, {
			cache: 'no-store',
			credentials: 'omit',
			signal: AbortSignal.timeout(timeout)
		}).then(
			(response) => response.ok,
			() => false
		);
		if (ok) this.#allowed = true;
		this.#set(ok ? { route, at: Date.now() } : undefined);
		return ok;
	}
}

function remember({ origin, publicOrigin }: Route): void {
	localStorage.setItem(STORED, JSON.stringify({ origin, publicOrigin }));
}

function stored(): Route | undefined {
	try {
		const { origin, publicOrigin } = JSON.parse(localStorage.getItem(STORED) ?? '{}');
		return typeof origin === 'string' && typeof publicOrigin === 'string' ? { origin, publicOrigin } : undefined;
	} catch {
		return undefined;
	}
}

/** Undefined in browsers that do not know this permission. */
async function localNetworkConsent(): Promise<PermissionState | undefined> {
	try {
		return (await navigator.permissions.query({ name: 'local-network' as PermissionName })).state;
	} catch {
		return undefined;
	}
}

export const homeNetwork = new HomeNetwork();
