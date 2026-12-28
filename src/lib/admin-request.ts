import { Code, ConnectError } from '@connectrpc/connect';
import type { SessionTokenProvider } from './session-interceptor.js';

type Options = {
	method?: 'GET' | 'PUT' | 'POST';
	body?: object;
	/** The version the person was looking at; the server refuses a change made against an older one. */
	revision?: number;
	signal?: AbortSignal;
};

const hasMessage = (error: unknown, message: string) => error instanceof ConnectError && error.rawMessage === message;

/** The server shows this only when the organization that grants roles is chosen. */
export const needsOrganization = (error: unknown) => hasMessage(error, 'ORGANIZATION_REQUIRED');

/** The server wants the person to prove again who they are; a long-open session is not enough. */
export const needsReverification = (error: unknown) => hasMessage(error, 'REVERIFICATION_REQUIRED');

/** The change is live, but the server did not write it to the history. Repeating it would be wrong. */
export const isMissingFromHistory = (error: unknown) => hasMessage(error, 'PUBLISHED_AUDIT_FAILED');

const CODES: Record<number, Code> = {
	400: Code.InvalidArgument,
	401: Code.Unauthenticated,
	403: Code.PermissionDenied,
	404: Code.NotFound,
	409: Code.Aborted,
	429: Code.ResourceExhausted,
	502: Code.Unavailable,
	503: Code.Unavailable,
	504: Code.Unavailable
};

/** Calls the administrator functions of UniSourceGO. Its errors look like those of the other server, so the panel shows them the same way. */
export function createAdminFetch(baseUrl: string, getSessionToken: SessionTokenProvider) {
	return async function call(path: string, { method = 'GET', body, revision, signal }: Options = {}): Promise<Response> {
		if (!baseUrl) throw new Error('Ta część panelu nie ma skonfigurowanego serwera.');
		const send = async (token: string) => {
			const headers: Record<string, string> = { Authorization: `Bearer ${token}` };
			if (body) headers['Content-Type'] = 'application/json';
			if (revision !== undefined) headers['If-Match'] = `revision-${revision}`;
			try {
				return await fetch(`${baseUrl.replace(/\/$/, '')}/v2/chmura/admin/${path}`, {
					method,
					headers,
					body: body && JSON.stringify(body),
					signal
				});
			} catch (error) {
				signal?.throwIfAborted();
				throw new ConnectError('', Code.Unavailable, undefined, undefined, error);
			}
		};

		const token = await getSessionToken();
		if (!token) throw new ConnectError('Brak aktywnej sesji Clerk.', Code.Unauthenticated);
		let response = await send(token);
		if (response.status === 401) {
			const fresh = await getSessionToken({ skipCache: true });
			if (fresh && fresh !== token) response = await send(fresh);
		}
		if (response.ok) return response;

		// A proxy on the way can answer with something that is not JSON.
		const answer = (await response.json().catch(() => undefined)) as { error?: { code?: string } } | undefined;
		throw new ConnectError(answer?.error?.code ?? '', CODES[response.status] ?? Code.Internal);
	};
}

/** `createAdminFetch` for functions that answer with JSON. */
export function createAdminRequest(baseUrl: string, getSessionToken: SessionTokenProvider) {
	const call = createAdminFetch(baseUrl, getSessionToken);
	return async <T>(path: string, options?: Options): Promise<T> => (await call(path, options)).json();
}
