import { Code, ConnectError } from '@connectrpc/connect';
import { QueryClient } from '@tanstack/svelte-query';
import { beforeEach, expect, it, vi } from 'vitest';
import type { Entry, ShareLink } from '#lib/gen/unisourcecfl/catalog/v1/catalog_pb.js';
import { keys } from './keys.js';
import { ShareActions } from './share-actions.js';
import type { EntryLink } from './shares.js';

const api = vi.hoisted(() => ({ createShare: vi.fn(), updateShare: vi.fn(), deleteShare: vi.fn(), listSpaceShares: vi.fn() }));
vi.mock('#lib/api.js', () => ({ shareLinks: api }));

const account = { userId: 'u', sessionId: 's' };
const entry = { id: 'p1', spaceId: 'main', name: 'Oferta.pdf' } as Entry;
const link = (id: string, fields = {}) => ({ id, address: id, revision: 1, downloadCount: 0n, ...fields }) as ShareLink;
const lost = () => new ConnectError('', Code.Unavailable);

let client: QueryClient;
let actions: ShareActions;
const cached = () => client.getQueryData<EntryLink[]>(keys.shares(account, 'main'))!.map((item) => item.link.id);

beforeEach(() => {
	vi.resetAllMocks();
	client = new QueryClient();
	client.setQueryData<EntryLink[]>(keys.shares(account, 'main'), [{ entryId: 'p0', link: link('stary') }]);
	actions = new ShareActions(client, account);
	api.createShare.mockResolvedValue({ share: link('nowy') });
});

it('nowy link ma losowy adres z nazwy pliku i trafia na listę', async () => {
	await actions.create(entry, { maxDownloads: 5n });
	expect(api.createShare.mock.calls[0][0]).toMatchObject({ spaceId: 'main', entryId: 'p1', maxDownloads: 5n });
	expect(api.createShare.mock.calls[0][0].slug).toMatch(/^oferta-[a-z2-9]{8}$/);
	expect(cached()).toEqual(['nowy', 'stary']);
});

it('ponowna próba po zerwanym połączeniu nie tworzy drugiego linku', async () => {
	api.createShare.mockRejectedValueOnce(lost()).mockRejectedValueOnce(lost());
	await expect(actions.create(entry, { password: 'a' })).rejects.toThrow();
	await actions.create(entry, { password: 'a' });
	const requests = api.createShare.mock.calls.map(([request]) => `${request.requestId} ${request.slug}`);
	expect(requests).toHaveLength(3);
	expect(new Set(requests).size).toBe(1);
	await actions.create(entry, { password: 'a' });
	expect(api.createShare.mock.calls[3][0].requestId).not.toBe(api.createShare.mock.calls[0][0].requestId);
});

it('zmiana danych między próbami to nowe zlecenie', async () => {
	api.createShare.mockRejectedValueOnce(lost()).mockRejectedValueOnce(lost());
	await expect(actions.create(entry, { password: 'a' })).rejects.toThrow();
	await actions.create(entry, { password: 'b' });
	expect(api.createShare.mock.calls[2][0].requestId).not.toBe(api.createShare.mock.calls[0][0].requestId);
});

it('wysyła tylko zmienione ustawienia', async () => {
	api.updateShare.mockResolvedValue({ share: link('stary', { revision: 2 }) });
	await actions.update('main', link('stary'), { maxDownloads: null });
	const [request] = api.updateShare.mock.calls[0];
	expect(request).toMatchObject({ shareId: 'stary', expectedRevision: 1, maxDownloads: 0n });
	expect(request.updateMask.paths).toEqual(['max_downloads']);
	expect(request.password).toBeUndefined();
	await actions.update('main', link('stary', { revision: 2 }), { expiresAt: null, password: '' });
	expect(api.updateShare.mock.calls[1][0].updateMask.paths).toEqual(['password', 'expires_at']);
	expect(api.updateShare.mock.calls[1][0].password).toBe('');
	expect(client.getQueryData<EntryLink[]>(keys.shares(account, 'main'))![0].link.revision).toBe(2);
});

it('usuwa link, także gdy ktoś zrobił to wcześniej', async () => {
	api.deleteShare.mockRejectedValue(new ConnectError('', Code.NotFound));
	await actions.remove('main', [link('stary')]);
	expect(cached()).toEqual([]);
});
