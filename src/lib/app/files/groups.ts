import { timestampDate } from '@bufbuild/protobuf/wkt';
import { EntryKind, type Entry } from '#lib/gen/unisourcecfl/catalog/v1/catalog_pb.js';
import type { SortBy } from '../data/catalog.js';

export type Group = { title: string; entries: Entry[] };

/** Splits an already sorted list; sections follow the order in which their first entry appears. */
export function groupEntries(entries: Entry[], sortBy: SortBy, now: Date): Group[] {
	const weekStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6);
	const titleOf = (entry: Entry) => {
		if (entry.kind === EntryKind.FOLDER) return 'Foldery';
		if (sortBy !== 'MODIFIED_AT') return 'Pliki';
		return entry.modifiedAt && timestampDate(entry.modifiedAt) >= weekStart ? 'Ostatnie 7 dni' : 'Wcześniej';
	};
	const groups = new Map<string, Entry[]>();
	for (const entry of entries) {
		const title = titleOf(entry);
		const group = groups.get(title);
		if (group) group.push(entry);
		else groups.set(title, [entry]);
	}
	return [...groups].map(([title, entries]) => ({ title, entries }));
}
