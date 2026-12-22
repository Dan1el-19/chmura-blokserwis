import { create } from '@bufbuild/protobuf';
import { timestampDate } from '@bufbuild/protobuf/wkt';
import { infiniteQueryOptions, type InfiniteData } from '@tanstack/svelte-query';
import { trash } from '#lib/api.js';
import {
	ListTrashRequestSchema,
	type Entry,
	type ListTrashResponse,
	type TrashItem
} from '#lib/gen/unisourcecfl/catalog/v1/catalog_pb.js';
import type { Account } from '../auth/session.svelte.js';
import { keys } from './keys.js';

const PAGE_SIZE = 50;
const DAY_MS = 86_400_000;

/** `folder` is what held the entry; missing when it lay at the top. */
export type Trashed = { entry: Entry; folder?: string; purgeAt: Date };

function flatten(data: InfiniteData<ListTrashResponse, string>): Trashed[] {
	const byId = new Map<string, Trashed>();
	const add = ({ entry, purgeAt, parentNames }: TrashItem) => {
		if (entry && purgeAt && !byId.has(entry.id))
			byId.set(entry.id, { entry, folder: parentNames.at(-1), purgeAt: timestampDate(purgeAt) });
	};
	for (const page of data.pages) page.items.forEach(add);
	return [...byId.values()];
}

/** The trash of a space, the latest first. */
export function trashOptions(account: Account, spaceId: string) {
	return infiniteQueryOptions({
		queryKey: keys.trash(account, spaceId),
		queryFn: ({ pageParam, signal }) =>
			trash.listTrash(create(ListTrashRequestSchema, { spaceId, pageSize: PAGE_SIZE, pageToken: pageParam }), { signal }),
		initialPageParam: '',
		getNextPageParam: (page) => page.nextPageToken || undefined,
		select: flatten
	});
}

/** Days until the server removes the entry; the last one counts as a whole day. */
export function daysLeft(purgeAt: Date, now: Date): number {
	return Math.max(1, Math.ceil((purgeAt.getTime() - now.getTime()) / DAY_MS));
}
