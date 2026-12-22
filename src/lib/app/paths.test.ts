import { expect, it } from 'vitest';
import { currentView, viewHref } from './paths.js';

it('buduje adresy widoków i folderów', () => {
	expect(viewHref('shared')).toBe('/');
	expect(viewHref('shared', 'a&b')).toBe('/?folder=a%26b');
	expect(viewHref('personal', 'a b')).toBe('/personal?folder=a%20b');
});

it('rozpoznaje widok po adresie', () => {
	expect(currentView('/personal')).toBe('personal');
	expect(currentView('/')).toBe('shared');
});
