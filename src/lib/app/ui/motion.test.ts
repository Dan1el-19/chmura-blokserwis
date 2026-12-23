import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { spring } from './motion.js';

it.each([
	[0.7, 10],
	[0.9, 9]
])('sprężyna %f rusza od zera, wychyla się lekko i staje na miejscu', (damping, swing) => {
	const path = Array.from({ length: 101 }, (_, i) => spring(i / 100, damping, swing));
	expect(path[0]).toBe(0);
	expect(path[100]).toBe(1);
	// The last step before the end is not a jump.
	expect(Math.abs(1 - path[99])).toBeLessThan(0.003);
	expect(Math.max(...path)).toBeLessThan(1.06);
	expect(path[25]).toBeGreaterThan(0.5);
});

it('bez zgody systemu na ruch wszystkie czasy są zerowe, a przycisk się nie kurczy', () => {
	const css = readFileSync('src/lib/app/app.css', 'utf8');
	const [still, moving] = css.split('@media (prefers-reduced-motion: no-preference)');
	const times = (part: string) => [...part.matchAll(/--t-(\w+): (\d+)ms/g)].map(([, name, ms]) => [name, Number(ms)] as const);
	expect(times(still)).toEqual([['quick', 0], ['base', 0], ['slow', 0]]);
	expect(still).toContain('--pressed: 1;');
	expect(times(moving).map(([name]) => name)).toEqual(['quick', 'base', 'slow']);
	expect(times(moving).every(([, ms]) => ms > 0 && ms <= 350)).toBe(true);
});
