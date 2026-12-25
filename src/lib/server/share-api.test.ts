import { expect, it, vi } from 'vitest';
import { readFolder, readShare, recordVisit, unlockShare } from './share-api.js';

vi.mock('$app/env/public', () => ({ PUBLIC_CLOUD_API_URL: 'https://api.example' }));

const info = { name: 'Oferta.pdf', sizeBytes: 300, requiresPassword: false, maxDownloads: null, downloadCount: 7, viewCount: 9, preview: null };
const answering = (...responses: Response[]) => {
	const fetch = vi.fn<typeof globalThis.fetch>(async () => responses.shift()!);
	return { fetch, visitor: { address: 'oferta', grant: 'klucz', fetch } };
};

it.each([
	[404, 'gone'],
	[400, 'gone'],
	[401, 'locked'],
	[429, 'unavailable'],
	[503, 'unavailable']
])('odpowiedź %i to stan %s', async (status, state) => {
	const { visitor } = answering(new Response('{}', { status }), new Response('{}', { status }));
	expect(await readShare(visitor)).toEqual({ state });
	expect(await readFolder(visitor)).toEqual({ state });
});

it('wyłączony serwer to nie to samo co awaria', async () => {
	const { visitor } = answering(Response.json({ code: 'SERVER_OFF' }, { status: 503 }));
	expect(await readShare(visitor)).toEqual({ state: 'off' });
});

it('brak sieci nie udaje nieaktywnego linku', async () => {
	const fetch = vi.fn().mockRejectedValue(new TypeError('fetch failed'));
	expect(await readShare({ address: 'oferta', fetch })).toEqual({ state: 'unavailable' });
});

it('link z hasłem nie zdradza nazwy, a plik nie zdradza liczników', async () => {
	const { fetch, visitor } = answering(
		Response.json({ ...info, requiresPassword: true }),
		Response.json({ kind: 'FOLDER', name: 'Umowy', requiresPassword: true }),
		Response.json(info)
	);
	expect(await readShare(visitor)).toEqual({ state: 'locked' });
	expect(await readShare(visitor)).toEqual({ state: 'locked' });
	expect(await readShare(visitor, 'p 1')).toEqual({ state: 'file', name: 'Oferta.pdf', sizeBytes: 300, limitReached: false, preview: null });
	const [url, init] = fetch.mock.calls[2];
	expect(String(url)).toBe('https://api.example/public/shares/oferta?file=p+1');
	expect(new Headers(init?.headers).get('X-Share-Grant')).toBe('klucz');
});

it('podgląd i wyczerpany limit', async () => {
	const preview = { url: 'https://pliki.example/1', expiresAt: '2030-01-01T00:00:00.000Z', contentType: 'application/pdf', mediaKind: 'PDF', contentId: 'c1' };
	const { visitor } = answering(Response.json({ ...info, preview }), Response.json({ ...info, maxDownloads: 7 }));
	expect(await readShare(visitor)).toMatchObject({
		preview: { kind: 'PDF', url: 'https://pliki.example/1', contentId: 'c1', expiresAt: '2030-01-01T00:00:00.000Z' }
	});
	expect(await readShare(visitor)).toMatchObject({ limitReached: true });
});

const part = (from: number, count: number, nextPageToken: string) =>
	Response.json({
		folder: { shareId: 's1', maxDownloads: 5, downloadCount: 5, viewCount: 3 },
		entries: Array.from({ length: count }, (_, index) => ({ id: `e${from + index}`, name: `${from + index}.jpg`, kind: 'FILE', sizeBytes: 1 })),
		breadcrumbs: [{ id: 'f1', name: 'Zdjęcia' }],
		nextPageToken
	});

it('części długiego folderu wracają razem', async () => {
	const { fetch, visitor } = answering(part(0, 50, 'a'), part(50, 50, 'b'), part(100, 20, ''));
	const folder = await readFolder(visitor, 'f1');
	expect(folder).toMatchObject({ state: 'folder', path: [{ id: 'f1', name: 'Zdjęcia' }], next: '', limitReached: true });
	expect(folder.state === 'folder' && folder.items.length).toBe(120);
	expect(JSON.stringify(folder)).not.toContain('Count');
	expect(fetch.mock.calls.map(([url]) => new URL(String(url)).search)).toEqual(['?folder=f1', '?folder=f1&pageToken=a', '?folder=f1&pageToken=b']);
});

it('bardzo długi folder zatrzymuje się na 1000 pozycji', async () => {
	const { fetch, visitor } = answering(...Array.from({ length: 21 }, (_, index) => part(index * 50, 50, `t${index}`)));
	expect(await readFolder(visitor)).toMatchObject({ next: 't19' });
	expect(fetch).toHaveBeenCalledTimes(20);
});

it('adres spoza zasad nie trafia do serwera', async () => {
	const { fetch, visitor } = answering();
	expect(await readShare({ ...visitor, address: '..' })).toEqual({ state: 'gone' });
	expect(await unlockShare({ ...visitor, address: 'a/b' }, 'x')).toBe('failed');
	await recordVisit({ ...visitor, address: '..' }, 'wizyta-1');
	expect(fetch).not.toHaveBeenCalled();
});

it.each([
	[Response.json({ ok: true, grant: 'g', expiresAt: 'jutro' }), { grant: 'g', expiresAt: 'jutro' }],
	[Response.json({ ok: true }), {}],
	[Response.json({ ok: false }, { status: 401 }), 'wrong'],
	[Response.json({}, { status: 429 }), 'wait'],
	[Response.json({}, { status: 503 }), 'failed']
])('hasło idzie w treści, wynik %#', async (response, result) => {
	const { fetch, visitor } = answering(response);
	expect(await unlockShare(visitor, 'tajne')).toEqual(result);
	const [url, init] = fetch.mock.calls[0];
	expect(String(url)).toBe('https://api.example/public/shares/oferta/unlock');
	expect(JSON.parse(String(init?.body))).toMatchObject({ password: 'tajne', requestId: expect.any(String) });
});
