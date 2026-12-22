import { timestampFromDate } from '@bufbuild/protobuf/wkt';
import { QueryClient } from '@tanstack/svelte-query';
import { expect, it, vi } from 'vitest';
import type { ShareLink } from '#lib/gen/unisourcecfl/catalog/v1/catalog_pb.js';
import { downloadsText, limitsText, linkState, sharesOptions, stateText } from './shares.js';

const api = vi.hoisted(() => ({ listSpaceShares: vi.fn() }));
vi.mock('#lib/api.js', () => ({ shareLinks: api }));

const now = new Date(2026, 11, 22, 12);
const link = (fields: object = {}) => ({ id: 'l1', address: 'a', downloadCount: 0n, revision: 1, ...fields }) as ShareLink;

it('wczytuje wszystkie strony i pomija unieważnione linki', async () => {
	const share = (id: string, entryId: string, fields = {}) => ({ share: link({ id, ...fields }), entryId });
	api.listSpaceShares
		.mockResolvedValueOnce({ shares: [share('l3', 'p1'), share('l2', 'p2', { revokedAt: {} })], nextPageToken: 't2' })
		.mockResolvedValueOnce({ shares: [share('l3', 'p1'), share('l1', 'p1')], nextPageToken: '' });
	const { queryKey, queryFn, select } = sharesOptions({ userId: 'u', sessionId: 's' }, 'main');
	const links = select!(await new QueryClient().fetchQuery({ queryKey, queryFn }));
	expect([...links].map(([entryId, items]) => [entryId, items.map((item) => item.id)])).toEqual([['p1', ['l3', 'l1']]]);
	expect(api.listSpaceShares.mock.calls.map(([request]) => [request.pageSize, request.pageToken])).toEqual([[100, ''], [100, 't2']]);
});

it('rozróżnia stany linku na granicy terminu i limitu', () => {
	const at = (ms: number) => timestampFromDate(new Date(now.getTime() + ms));
	expect(linkState(link(), now)).toBe('active');
	expect(linkState(link({ expiresAt: at(1) }), now)).toBe('active');
	expect(linkState(link({ expiresAt: at(0) }), now)).toBe('expired');
	expect(linkState(link({ maxDownloads: 3n, downloadCount: 2n }), now)).toBe('active');
	expect(linkState(link({ maxDownloads: 3n, downloadCount: 3n }), now)).toBe('limit');
	expect(stateText(link({ paused: true, expiresAt: at(0) }), now)).toBe('Wyłączony');
});

it('opisuje pobrania i ograniczenia', () => {
	expect([0n, 1n, 3n, 5n, 22n].map((downloadCount) => downloadsText(link({ downloadCount })))).toEqual([
		'bez pobrań', '1 pobranie', '3 pobrania', '5 pobrań', '22 pobrania'
	]);
	expect(limitsText(undefined)).toBe('bez ograniczeń');
	expect(limitsText(link({ hasPassword: true, maxDownloads: 10n, expiresAt: timestampFromDate(new Date(2026, 8, 30, 23)) }))).toBe(
		'hasło, do 10 pobrań, do 30.09.2026'
	);
	expect(limitsText(link({ maxDownloads: 1n }))).toBe('do 1 pobrania');
});
