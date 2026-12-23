import { expect, it, vi } from 'vitest';
import { longDay, quotesOptions, shortDay } from './quotes.js';

vi.mock('#lib/api.js', () => ({ getQuoteClient: vi.fn() }));

const page = (...ids: string[]) => ({ quotes: ids.map((id) => ({ id })) }) as never;

it('goes on only after a full page', () => {
	const { getNextPageParam } = quotesOptions({ userId: 'u', sessionId: 's' }, false);
	const full = page(...Array.from({ length: 20 }, (_, index) => `q${index}`));
	expect(getNextPageParam(full, [full], 20, [0, 20])).toBe(40);
	expect(getNextPageParam(page('q1'), [], 0, [0])).toBeUndefined();
});

it('shows once a quote that came on two pages', () => {
	const { select } = quotesOptions({ userId: 'u', sessionId: 's' }, false);
	const data = { pages: [page('a', 'b'), page('b', 'c')], pageParams: [0, 20] };
	expect(select!(data).map(({ id }) => id)).toEqual(['a', 'b', 'c']);
});

it('writes days without moving them between time zones', () => {
	const now = new Date(2026, 11, 23);
	expect(shortDay('2026-12-01', now)).toBe('1 gru');
	expect(shortDay('2025-01-31', now)).toBe('31 sty 2025');
	expect(longDay('2026-12-22')).toBe('22 grudnia 2026');
	expect(shortDay('', now)).toBe('');
	expect(longDay('jutro')).toBe('');
});
