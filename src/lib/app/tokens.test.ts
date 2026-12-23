import { globSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

it('komponenty nie wpisują kolorów na sztywno', () => {
	const files = globSync('src/lib/app/**/*.svelte');
	const offenders = files.filter((f) => /#[0-9a-f]{3,8}\b|rgba?\(|\b(?:bg|text|border)-(?:gray|zinc|blue|red)-\d/i.test(readFileSync(f, 'utf8')));
	expect(offenders).toEqual([]);
});

it('każdy token ma wartość w obu motywach', () => {
	const css = readFileSync('src/lib/app/app.css', 'utf8');
	const [light, dark] = css.split('prefers-color-scheme: dark').map((part) => new Set([...part.matchAll(/(--c-[a-z-]+):/g)].map((m) => m[1])));
	expect([...dark].sort()).toEqual([...light].sort());
	expect(dark.size).toBe(30);
});
