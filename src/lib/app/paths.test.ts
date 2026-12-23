import { expect, it } from 'vitest';
import { currentView, quoteHref, showsFiles, showsQuotes, trashHref, trashView, viewHref } from './paths.js';

it('buduje adresy widoków i folderów', () => {
	expect(viewHref('shared')).toBe('/');
	expect(viewHref('shared', 'a&b')).toBe('/?folder=a%26b');
	expect(viewHref('personal', 'a b')).toBe('/personal?folder=a%20b');
});

it('rozpoznaje widok po adresie', () => {
	expect(currentView('/personal')).toBe('personal');
	expect(currentView('/')).toBe('shared');
});

it('kosz ma osobny adres dla plików prywatnych', () => {
	expect([trashHref('shared'), trashHref('personal')]).toEqual(['/trash', '/trash?pliki=prywatne']);
	expect(trashView(new URL('http://localhost/trash?pliki=prywatne'))).toBe('personal');
	expect(trashView(new URL('http://localhost/trash?pliki=cokolwiek'))).toBe('shared');
	expect(['/', '/personal', '/trash', '/settings'].map(showsFiles)).toEqual([true, true, false, false]);
});

it('wyceny nie są listą plików', () => {
	expect(quoteHref('a/b')).toBe('/wyceny/a%2Fb');
	expect(['/wyceny', '/wyceny/nowa', '/wycenyx'].map(showsQuotes)).toEqual([true, true, false]);
	expect(['/wyceny', '/wyceny/nowa'].map(showsFiles)).toEqual([false, false]);
});
