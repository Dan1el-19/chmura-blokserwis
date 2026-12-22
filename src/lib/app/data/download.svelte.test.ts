import { Code, ConnectError } from '@connectrpc/connect';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { Entry } from '#lib/gen/unisourcecfl/catalog/v1/catalog_pb.js';
import { download, downloadMessage } from './download.js';

const { getDownload } = vi.hoisted(() => ({ getDownload: vi.fn() }));
vi.mock('#lib/api.js', () => ({ catalog: { getDownload } }));

const file = (id: string) => ({ id, name: `${id}.pdf`, spaceId: 'main', kind: 2 }) as Entry;
const folder = { id: 'f', name: 'Umowy', spaceId: 'main', kind: 1 } as Entry;
const frames = () => [...document.querySelectorAll('iframe[hidden]')];

beforeEach(() => vi.resetAllMocks());
afterEach(() => frames().forEach((frame) => frame.remove()));

it('pobiera wiele plików, najwyżej cztery prośby naraz, a foldery pomija', async () => {
	let open = 0;
	let most = 0;
	getDownload.mockImplementation(async () => {
		most = Math.max(most, ++open);
		await new Promise((resolve) => setTimeout(resolve, 5));
		open--;
		return { url: 'about:blank' };
	});
	const result = await download([folder, ...[...'abcdef'].map(file)]);
	expect(most).toBe(4);
	expect(frames()).toHaveLength(6);
	expect(downloadMessage(result)).toBe('Pobieranie: 6. Folderów nie da się pobrać.');
});

it('mówi, czego nie udało się pobrać i dlaczego', async () => {
	getDownload.mockImplementation(async ({ entryId }) => {
		if (entryId === 'b') throw new ConnectError('', Code.NotFound);
		return { url: 'about:blank' };
	});
	const result = await download([file('a'), file('b')]);
	expect(result.failed.map((entry) => entry.id)).toEqual(['b']);
	expect(downloadMessage(result)).toBe('Pobieranie: 1. Nie udało się pobrać: 1. Nie znaleziono elementu. Odśwież widok.');
});
