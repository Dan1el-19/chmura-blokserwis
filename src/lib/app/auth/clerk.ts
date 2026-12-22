import type { Clerk } from '@clerk/clerk-js';

const CLERK_JS_VERSION = '6.50.6';
const INVALID_KEY = 'Nieprawidłowy klucz publikowalny Clerk.';

let pending: Promise<Clerk> | undefined;

/** The Frontend API domain is base64-encoded in the publishable key. */
export function clerkScriptUrl(publishableKey: string): string {
	const [, encodedDomain] = /^pk_(?:test|live)_(.+)$/.exec(publishableKey) ?? [];
	if (!encodedDomain) throw new Error(INVALID_KEY);

	let domain: string;
	try {
		domain = atob(encodedDomain).replace(/\$$/, '');
	} catch {
		throw new Error(INVALID_KEY);
	}
	if (!/^[a-z0-9.-]+$/i.test(domain)) throw new Error(INVALID_KEY);

	return `https://${domain}/npm/@clerk/clerk-js@${CLERK_JS_VERSION}/dist/clerk.browser.js`;
}

function appendScript(publishableKey: string): Promise<void> {
	return new Promise((resolve, reject) => {
		const script = document.createElement('script');
		script.src = clerkScriptUrl(publishableKey);
		script.async = true;
		script.crossOrigin = 'anonymous';
		script.dataset.clerkPublishableKey = publishableKey;
		script.onload = () => resolve();
		script.onerror = () => {
			script.remove();
			reject(new Error('Nie udało się wczytać logowania. Sprawdź połączenie i spróbuj ponownie.'));
		};
		document.head.appendChild(script);
	});
}

async function load(publishableKey: string): Promise<Clerk> {
	if (!window.Clerk) await appendScript(publishableKey);
	const clerk = window.Clerk;
	if (!clerk) throw new Error('Serwis logowania nie odpowiedział poprawnie.');
	await clerk.load();
	return clerk;
}

export function loadClerk(publishableKey: string): Promise<Clerk> {
	pending ??= load(publishableKey).catch((error: unknown) => {
		pending = undefined;
		throw error;
	});
	return pending;
}
