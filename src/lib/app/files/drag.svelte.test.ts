import { expect, it, vi } from 'vitest';
import type { Entry } from '#lib/gen/unisourcecfl/catalog/v1/catalog_pb.js';
import { Drag } from './drag.svelte.js';

const folder = (id: string, parentId?: string) => ({ id, name: id, kind: 1, spaceId: 'main', parentId }) as Entry;
const place = (path: Entry[], spaceId = 'main') => ({
	target: { spaceId, folderId: path.at(-1)?.id ?? '', label: 'Cel' },
	path
});

it('nie pozwala upuścić tam, gdzie wszystko już leży, ani folderu w nim samym', () => {
	const drag = new Drag(vi.fn(), vi.fn());
	const [umowy, aneksy, oferty] = [folder('umowy'), folder('aneksy', 'umowy'), folder('oferty')];
	expect(drag.canDrop(place([oferty]))).toBe(false);
	drag.entries = [umowy];
	expect(drag.canDrop(place([]))).toBe(false);
	expect(drag.canDrop(place([umowy]))).toBe(false);
	expect(drag.canDrop(place([umowy, aneksy]))).toBe(false);
	expect(drag.canDrop(place([oferty]))).toBe(true);
	expect(drag.canDrop(place([], 'personal'))).toBe(true);
	drag.entries = [umowy, aneksy];
	expect(drag.canDrop(place([]))).toBe(true);
});
