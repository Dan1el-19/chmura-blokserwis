import { Code } from '@connectrpc/connect';
import { afterEach, expect, it, vi } from 'vitest';
import { createAdminRequest, isMissingFromHistory, needsOrganization } from './admin-request.js';

const reply = (status: number, body: unknown = {}) => new Response(JSON.stringify(body), { status });
const answer = (...responses: Response[]) => {
	const fetch = vi.fn<typeof globalThis.fetch>();
	for (const response of responses) fetch.mockResolvedValueOnce(response);
	vi.stubGlobal('fetch', fetch);
	return fetch;
};
const request = createAdminRequest('https://serwer.example/', async (options) => (options?.skipCache ? 'nowy' : 'stary'));

afterEach(() => vi.unstubAllGlobals());

it('wysyła zapis z numerem wersji', async () => {
	const fetch = answer(reply(200, { revision: 5 }));
	await expect(request('runtime-config', { method: 'PUT', body: { mode: 'normal' }, revision: 4 })).resolves.toEqual({ revision: 5 });
	expect(fetch).toHaveBeenCalledWith(
		'https://serwer.example/v2/chmura/admin/runtime-config',
		expect.objectContaining({
			method: 'PUT',
			body: '{"mode":"normal"}',
			headers: { Authorization: 'Bearer stary', 'Content-Type': 'application/json', 'If-Match': 'revision-4' }
		})
	);
});

it('po wygaśnięciu sesji próbuje raz z nowym tokenem', async () => {
	const fetch = answer(reply(401), reply(200, { users: [] }));
	await expect(request('users')).resolves.toEqual({ users: [] });
	expect(fetch.mock.lastCall?.[1]?.headers).toEqual({ Authorization: 'Bearer nowy' });

	answer(reply(401), reply(401));
	await expect(request('users')).rejects.toMatchObject({ code: Code.Unauthenticated });
});

it.each([
	[403, Code.PermissionDenied],
	[404, Code.NotFound],
	[409, Code.Aborted],
	[500, Code.Internal],
	[503, Code.Unavailable]
])('odpowiedź %i zamienia na błąd', async (status, code) => {
	answer(reply(status, { error: { code: 'X' } }));
	await expect(request('users')).rejects.toMatchObject({ code });
});

it('odróżnia brak organizacji i zmianę bez wpisu w historii', async () => {
	answer(reply(403, { error: { code: 'ORGANIZATION_REQUIRED' } }));
	await expect(request('users')).rejects.toSatisfy(needsOrganization);
	answer(reply(500, { error: { code: 'PUBLISHED_AUDIT_FAILED' }, published: true }));
	await expect(request('users')).rejects.toSatisfy(isMissingFromHistory);
	answer(reply(403, { error: { code: 'PERMISSION_DENIED' } }));
	await expect(request('users')).rejects.not.toSatisfy(needsOrganization);
});

it('przerwany internet to brak połączenia, a nie błąd w kodzie', async () => {
	vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
	await expect(request('users')).rejects.toMatchObject({ code: Code.Unavailable });
});

it('bez sesji i bez adresu serwera nic nie wysyła', async () => {
	const fetch = answer();
	await expect(createAdminRequest('https://serwer.example', async () => null)('users')).rejects.toMatchObject({ code: Code.Unauthenticated });
	await expect(createAdminRequest('', async () => 'token')('users')).rejects.toThrow('nie ma skonfigurowanego serwera');
	expect(fetch).not.toHaveBeenCalled();
});
