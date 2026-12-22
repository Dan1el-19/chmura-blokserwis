import { timestampFromDate } from '@bufbuild/protobuf/wkt';
import { expect, it } from 'vitest';
import { formatDay, formatSize, splitName } from './format.js';

const ts = (iso: string) => timestampFromDate(new Date(iso));

it('pokazuje rozmiar w jednostkach dziesiętnych', () => {
	expect([0n, 999n, 940_000n, 5_400_000n, 1_250_000_000n].map(formatSize)).toEqual(['0 B', '999 B', '940 KB', '5,4 MB', '1,3 GB']);
	expect(formatSize(999_999n)).toBe('1 MB');
	expect(formatSize(undefined)).toBe('');
});

it('dodaje rok tylko do dat z innych lat', () => {
	const now = new Date('2026-12-22T10:00:00Z');
	expect(formatDay(ts('2026-12-21T10:00:00Z'), now)).toBe('21 gru');
	expect(formatDay(ts('2025-12-21T10:00:00Z'), now)).toBe('21 gru 2025');
	expect(formatDay(undefined, now)).toBe('');
});

it('oddziela rozszerzenie od nazwy', () => {
	expect(splitName('Rzut parteru.dwg')).toEqual({ stem: 'Rzut parteru', ext: '.dwg' });
	expect(splitName('.env')).toEqual({ stem: '.env', ext: '' });
	expect(splitName('Umowa nr 1. wersja ostateczna')).toEqual({ stem: 'Umowa nr 1. wersja ostateczna', ext: '' });
});
