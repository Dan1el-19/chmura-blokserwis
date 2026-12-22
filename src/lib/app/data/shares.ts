import { create } from '@bufbuild/protobuf';
import { timestampDate } from '@bufbuild/protobuf/wkt';
import { queryOptions } from '@tanstack/svelte-query';
import { shareLinks } from '#lib/api.js';
import { ListSpaceSharesRequestSchema, type ShareLink } from '#lib/gen/unisourcecfl/catalog/v1/catalog_pb.js';
import type { Account } from '../auth/session.svelte.js';
import { counted } from '../ui/plural.js';
import { keys } from './keys.js';

const PAGE_SIZE = 100;

export type EntryLink = { entryId: string; link: ShareLink };
/** Links that still exist, by the entry they lead to, the newest first. */
export type Links = ReadonlyMap<string, ShareLink[]>;
export type LinkState = 'active' | 'paused' | 'expired' | 'limit';

function byEntry(links: EntryLink[]): Links {
	const result = new Map<string, ShareLink[]>();
	const seen = new Set<string>();
	for (const { entryId, link } of links) {
		// A link can move to the next page between two requests.
		if (seen.has(link.id)) continue;
		seen.add(link.id);
		result.set(entryId, [...(result.get(entryId) ?? []), link]);
	}
	return result;
}

/** Every link of a space, because the list of files marks each entry that has one. */
export function sharesOptions(account: Account, spaceId: string) {
	return queryOptions({
		queryKey: keys.shares(account, spaceId),
		queryFn: async ({ signal }) => {
			const links: EntryLink[] = [];
			let pageToken = '';
			do {
				const page = await shareLinks.listSpaceShares(
					create(ListSpaceSharesRequestSchema, { spaceId, pageSize: PAGE_SIZE, pageToken }),
					{ signal }
				);
				for (const { share, entryId } of page.shares)
					if (share && !share.revokedAt) links.push({ entryId, link: share });
				pageToken = page.nextPageToken;
			} while (pageToken);
			return links;
		},
		select: byEntry
	});
}

export function linkState(link: ShareLink, now: Date): LinkState {
	if (link.paused) return 'paused';
	if (link.expiresAt && timestampDate(link.expiresAt) <= now) return 'expired';
	if (link.maxDownloads !== undefined && link.downloadCount >= link.maxDownloads) return 'limit';
	return 'active';
}

const STATE_TEXTS: Record<LinkState, string> = {
	active: '',
	paused: 'Wyłączony',
	expired: 'Wygasł',
	limit: 'Limit wykorzystany'
};

/** Why the link does not work, or nothing when it does. */
export function stateText(link: ShareLink, now: Date): string {
	return STATE_TEXTS[linkState(link, now)];
}

export function downloadsText({ downloadCount }: ShareLink): string {
	return downloadCount ? counted(downloadCount, 'pobranie', 'pobrania', 'pobrań') : 'bez pobrań';
}

const day = new Intl.DateTimeFormat('pl-PL', { day: '2-digit', month: '2-digit', year: 'numeric' });

export function limitsText(link: ShareLink | undefined): string {
	const limits = [
		link?.hasPassword && 'hasło',
		link?.maxDownloads !== undefined && `do ${counted(link.maxDownloads, 'pobrania', 'pobrań', 'pobrań')}`,
		link?.expiresAt && `do ${day.format(timestampDate(link.expiresAt))}`
	].filter(Boolean);
	return limits.join(', ') || 'bez ograniczeń';
}
