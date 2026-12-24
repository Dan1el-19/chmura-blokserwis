import { isHttpError, isRedirect } from '@sveltejs/kit';
import { expect, it, vi } from 'vitest';
import { load } from './+page.server.js';

type Upstream = (url: URL, init: RequestInit) => Promise<Response>;

/** What the browser gets: the address it is sent to, or the status of the error page. */
async function open(upstream: Upstream, query = '', grant?: string) {
	const url = new URL(`https://chmura.blokserwis.pl/s/public-token/download${query}`);
	const setHeaders = vi.fn();
	const event = {
		params: { address: 'public-token' },
		cookies: { get: () => grant },
		request: new Request(url),
		url,
		fetch: upstream,
		setHeaders
	} as unknown as Parameters<typeof load>[0];
	const thrown = await Promise.resolve(load(event)).catch((cause: unknown) => cause);
	expect(setHeaders.mock.calls[0][0]).toMatchObject({ 'cache-control': 'no-store, private' });
	if (isRedirect(thrown)) return { status: thrown.status, location: String(thrown.location) };
	if (isHttpError(thrown)) return { status: thrown.status };
	throw thrown;
}

it('forwards the HttpOnly grant, the stable request id and the file before redirecting', async () => {
	const upstream = vi.fn<Upstream>(
		async () => new Response(null, { status: 302, headers: { Location: 'https://storage.example/signed' } })
	);
	expect(await open(upstream, '?requestId=download-attempt-1&file=plan', 'opaque-grant')).toEqual({
		status: 302,
		location: 'https://storage.example/signed'
	});
	const [url, init] = upstream.mock.calls[0];
	expect(url.searchParams.get('file')).toBe('plan');
	expect(new Headers(init.headers).get('X-Share-Grant')).toBe('opaque-grant');
	expect(new Headers(init.headers).get('X-Request-ID')).toBe('download-attempt-1');
});

it('sends a protected direct-download URL to the password form', async () => {
	expect(await open(async () => new Response('', { status: 401 }))).toEqual({ status: 303, location: '/s/public-token' });
});

it.each([
	[404, 404],
	[409, 409],
	[410, 410],
	[429, 404],
	[503, 503]
])('answers %i from the API with the error page %i', async (upstream, status) => {
	expect(await open(async () => new Response('', { status: upstream }))).toEqual({ status });
});

it('keeps a lost connection to the API retryable', async () => {
	expect(await open(async () => Promise.reject(new TypeError('fetch failed')))).toEqual({ status: 503 });
});
