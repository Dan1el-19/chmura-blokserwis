import { expect, it } from 'vitest';
import { addressFrom, isValidAddress, randomPart } from './address.js';

it('robi adres z nazwy pliku', () => {
	expect(addressFrom('Żółta łódź.pdf', 'k7f3q9x2')).toBe('zolta-lodz-k7f3q9x2');
	expect(addressFrom('Oferta (nr 12) – Łódź.docx', 'k7f3q9x2')).toBe('oferta-nr-12-lodz-k7f3q9x2');
});

it('każda nazwa daje poprawny adres', () => {
	for (const name of ['???', '图纸.pdf', '-', '.pdf', 'a'.repeat(255), `${'a'.repeat(54)} b.pdf`]) {
		const address = addressFrom(name, 'k7f3q9x2');
		expect(address, name).toMatch(/k7f3q9x2$/);
		expect(address.length, name).toBeLessThanOrEqual(64);
		expect(isValidAddress(address), address).toBe(true);
	}
});

it('losowa część ma 8 znaków i się nie powtarza', () => {
	const parts = Array.from({ length: 100 }, randomPart);
	for (const part of parts) expect(part).toMatch(/^[a-z2-9]{8}$/);
	expect(new Set(parts).size).toBe(100);
});

it('sprawdza własny adres', () => {
	for (const address of ['abc', 'oferta-12', 'a'.repeat(64)]) expect(isValidAddress(address), address).toBe(true);
	for (const address of ['ab', 'a'.repeat(65), '-abc', 'abc-', 'Abc', 'łódź', 'a b c', 'a/b'])
		expect(isValidAddress(address), address).toBe(false);
});
