import { timestampFromDate } from '@bufbuild/protobuf/wkt';
import { expect, it } from 'vitest';
import type { ShareLink } from '#lib/gen/unisourcecfl/catalog/v1/catalog_pb.js';
import { readDraft, savedValues } from './draft.js';

const now = new Date(2026, 11, 22, 12);
const link = {
	address: 'oferta-k7f3q9x2',
	hasPassword: true,
	maxDownloads: 10n,
	expiresAt: timestampFromDate(new Date(2027, 0, 5, 14, 30))
} as ShareLink;
const read = (draft: Parameters<typeof readDraft>[0], of: ShareLink | undefined = link) => readDraft(draft, of, now);

it('bez zmian nie ma co zapisać', () => {
	expect(savedValues(link)).toEqual({ limit: '10', day: '2027-01-05', address: 'oferta-k7f3q9x2' });
	expect(read({})).toEqual({ changes: {}, problems: {} });
	expect(read({ password: '', limit: ' 10 ', day: '2027-01-05', address: 'Oferta-K7F3Q9X2' })).toEqual({ changes: {}, problems: {} });
});

it('zapisuje tylko zmienione pola', () => {
	expect(read({ limit: '5' }).changes).toEqual({ maxDownloads: 5n });
	expect(read({ day: '2026-12-31' }).changes).toEqual({ expiresAt: new Date(2026, 11, 31, 23, 59, 59, 999) });
	expect(read({ address: ' Nowa-Oferta ' }).changes).toEqual({ slug: 'nowa-oferta' });
	expect(read({ password: 'haslo' }).changes).toEqual({ password: 'haslo' });
});

it('puste pole usuwa limit i termin, a przycisk hasło', () => {
	expect(read({ limit: '', day: '', removePassword: true }).changes).toEqual({ maxDownloads: null, expiresAt: null, password: '' });
	expect(read({ removePassword: true, password: 'nowe' }).changes).toEqual({ password: 'nowe' });

	expect(readDraft({ limit: '', day: '', address: '' }, undefined, now)).toEqual({ changes: {}, problems: {} });
});

it('mówi, które pole jest złe', () => {
	for (const limit of ['0', '-1', '1,5', '1.5', 'dużo', '9'.repeat(16)]) {
		expect(read({ limit }).problems, limit).toHaveProperty('limit');
		expect(read({ limit }).changes, limit).toEqual({});
	}
	expect(read({ day: '2026-12-21' }).problems).toHaveProperty('day');
	expect(read({ day: '2026-12-22' }).problems).toEqual({});
	expect(read({ address: '' }).problems).toHaveProperty('address');
	expect(read({ address: 'łódź' }).problems).toHaveProperty('address');
});
