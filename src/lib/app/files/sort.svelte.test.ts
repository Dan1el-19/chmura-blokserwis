import { beforeEach, expect, it } from 'vitest';
import { SortChoice } from './sort.svelte.js';

beforeEach(() => localStorage.clear());

it('drugie wybranie tej samej kolumny odwraca kierunek, a wybór ma każda osoba własny', () => {
	const sort = new SortChoice('u1', 'main');
	expect(sort.value).toEqual({ by: 'MODIFIED_AT', direction: 'DESC', fileType: 'ALL' });
	sort.choose('NAME');
	expect(sort.value.direction).toBe('ASC');
	sort.choose('NAME');
	expect(sort.value.direction).toBe('DESC');
	sort.filter('PDF');
	expect(new SortChoice('u1', 'main').value).toEqual({ by: 'NAME', direction: 'DESC', fileType: 'PDF' });
	expect(new SortChoice('u2', 'main').value.by).toBe('MODIFIED_AT');
	expect(new SortChoice('u1', 'personal').value.by).toBe('MODIFIED_AT');
});

it.each(['{', 'null', '{"by":"toString","direction":"ASC","fileType":"ALL"}'])('zepsuty zapis daje wybór początkowy: %s', (saved) => {
	localStorage.setItem('chmura:sortowanie:u1:main', saved);
	expect(new SortChoice('u1', 'main').value.by).toBe('MODIFIED_AT');
});
