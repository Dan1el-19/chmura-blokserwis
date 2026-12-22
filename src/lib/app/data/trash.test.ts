import { expect, it, vi } from 'vitest';
import { daysLeft } from './trash.js';

vi.mock('#lib/api.js', () => ({ trash: {} }));

it('liczy dni w górę, a najmniej jeden', () => {
	const now = new Date(2026, 11, 22, 12);
	const left = (hours: number) => daysLeft(new Date(now.getTime() + hours * 3_600_000), now);
	expect([-5, 0, 1, 24, 25, 30 * 24].map(left)).toEqual([1, 1, 1, 1, 2, 30]);
});
