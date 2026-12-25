import { error, redirect } from '@sveltejs/kit';
import { resolve } from '$app/paths';
import { isServerOff } from '#lib/server/share-api.js';
import { privateResponseHeaders, shareApiHeaders, shareApiUrl, shareGrantCookieName } from '#lib/server/share-proxy.js';
import type { PageServerLoad } from './$types';

export const prerender = false;

/** Leads to the file itself. The page appears only when there is nothing to download, see `+error.svelte`. */
export const load: PageServerLoad = async ({ params: { address }, url, cookies, request, fetch, setHeaders }) => {
	setHeaders(Object.fromEntries(privateResponseHeaders()));

	const suppliedId = url.searchParams.get('requestId');
	const requestId =
		suppliedId && suppliedId.length >= 8 && suppliedId.length <= 100
			? suppliedId
			: request.headers.get('x-request-id') || crypto.randomUUID();
	const upstreamUrl = shareApiUrl(address, '/download');
	const file = url.searchParams.get('file');
	if (file) upstreamUrl.searchParams.set('file', file);

	const response = await fetch(upstreamUrl, {
		redirect: 'manual',
		cache: 'no-store',
		referrerPolicy: 'no-referrer',
		headers: shareApiHeaders(cookies.get(shareGrantCookieName(address)), requestId)
	}).catch(() => error(503));

	const location = response.headers.get('location');
	if (response.status === 302 && location) redirect(302, location, { external: true });
	if (await isServerOff(response)) error(503, 'SERVER_OFF');
	// The page of the link asks for the password.
	if (response.status === 401) redirect(303, resolve('/s/[address]', { address }));
	if (response.status === 409 || response.status === 410 || response.status >= 500) error(response.status);
	error(404);
};
