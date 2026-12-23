import { expect, it } from 'vitest';
import { inOrder } from './order.js';

it('foldery przed plikami, a liczby w nazwach po kolei', () => {
	const item = (name: string, kind: 'FILE' | 'FOLDER' = 'FILE') => ({ id: name, name, kind, sizeBytes: null });
	const items = [item('Zdjęcie 10.jpg'), item('Żuraw.jpg'), item('Zdjęcie 2.jpg'), item('Umowy', 'FOLDER'), item('Ławka.jpg')];
	expect(inOrder(items).map(({ name }) => name)).toEqual(['Umowy', 'Ławka.jpg', 'Zdjęcie 2.jpg', 'Zdjęcie 10.jpg', 'Żuraw.jpg']);
});
