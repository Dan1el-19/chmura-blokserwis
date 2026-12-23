import type { SharedItem } from '#lib/share.js';

const names = new Intl.Collator('pl', { numeric: true });

/** Folders first, then by name; the API gives the order in which things were added. */
export function inOrder(items: SharedItem[]): SharedItem[] {
	return items.toSorted((a, b) =>
		a.kind === b.kind ? names.compare(a.name, b.name) : a.kind === 'FOLDER' ? -1 : 1
	);
}
