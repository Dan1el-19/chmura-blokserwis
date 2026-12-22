import { expect, it } from 'vitest';
import type { Entry } from '#lib/gen/unisourcecfl/catalog/v1/catalog_pb.js';
import { countLabel, Selection } from './selection.svelte.js';

const entry = (id: string) => ({ id }) as Entry;
const ids = (selection: Selection) => selection.entries.map((item) => item.id).join('');

it('Shift zaznacza zakres w kolejności na ekranie, także w górę', () => {
	const selection = new Selection(() => [...'abcdef'].map(entry));
	selection.toggle('b');
	selection.toggle('d', true);
	expect(ids(selection)).toBe('bcd');
	selection.toggle('a', true);
	expect(ids(selection)).toBe('abcd');
	selection.toggle('c', true);
	expect(ids(selection)).toBe('d');
	selection.all();
	expect(selection.count).toBe(6);
	selection.clear();
	selection.toggle('e', true);
	expect(ids(selection)).toBe('e');
});

it('plik, który zniknął z listy, znika z zaznaczenia', () => {
	let visible = $state([entry('a'), entry('b')]);
	const selection = new Selection(() => visible);
	selection.all();
	visible = [entry('b')];
	expect(ids(selection)).toBe('b');
	expect(selection.count).toBe(1);
});

it('liczba ma polską odmianę', () => {
	expect([1, 2, 5, 12, 22].map(countLabel)).toEqual([
		'1 zaznaczony',
		'2 zaznaczone',
		'5 zaznaczonych',
		'12 zaznaczonych',
		'22 zaznaczone'
	]);
});
