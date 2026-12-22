import { timestampFromDate } from '@bufbuild/protobuf/wkt';
import { expect, it } from 'vitest';
import type { Entry } from '#lib/gen/unisourcecfl/catalog/v1/catalog_pb.js';
import type { SortBy } from '../data/catalog.js';
import { groupEntries } from './groups.js';

const file = (name: string, at: Date) => ({ id: name, name, kind: 2, modifiedAt: timestampFromDate(at) }) as Entry;
const folder = { id: 'f', name: 'Umowy', kind: 1 } as Entry;
const now = new Date(2026, 11, 22, 12);
const fresh = file('a', new Date(2026, 11, 16, 0, 1));
const old = file('b', new Date(2026, 11, 15, 23, 59));

it('dzieli pliki według daty tylko przy sortowaniu po dacie zmiany', () => {
	const titles = (by: SortBy) => groupEntries([folder, fresh, old], by, now).map((g) => [g.title, g.entries.length]);
	expect(titles('MODIFIED_AT')).toEqual([['Foldery', 1], ['Ostatnie 7 dni', 1], ['Wcześniej', 1]]);
	expect(titles('NAME')).toEqual([['Foldery', 1], ['Pliki', 2]]);
});

it('przy najstarszych na górze sekcje też idą od najstarszych', () => {
	expect(groupEntries([old, fresh], 'MODIFIED_AT', now).map((g) => g.title)).toEqual(['Wcześniej', 'Ostatnie 7 dni']);
});
