import { timestampDate } from '@bufbuild/protobuf/wkt';
import type { ShareLink } from '#lib/gen/unisourcecfl/catalog/v1/catalog_pb.js';
import { isValidAddress } from './address.js';

/** What to change in a link; `null` takes the limit or the date away, an empty password takes the password away. */
export type LinkChanges = {
	slug?: string;
	password?: string;
	maxDownloads?: bigint | null;
	expiresAt?: Date | null;
	paused?: boolean;
};
/** Text of the fields that someone touched. */
export type Draft = { password?: string; removePassword?: boolean; limit?: string; day?: string; address?: string };
export type Problems = { limit?: string; day?: string; address?: string };

const two = (value: number) => String(value).padStart(2, '0');

/** The day in the form a date field uses, in local time. */
export function dayOf(date: Date): string {
	return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}

function endOf(day: string): Date {
	const [year, month, date] = day.split('-').map(Number);
	return new Date(year, month - 1, date, 23, 59, 59, 999);
}

/** What the fields show for a saved link; for a new one all of them are empty. */
export function savedValues(link: ShareLink | undefined): { limit: string; day: string; address: string } {
	return {
		limit: link?.maxDownloads?.toString() ?? '',
		day: link?.expiresAt ? dayOf(timestampDate(link.expiresAt)) : '',
		address: link?.address ?? ''
	};
}

/** Only fields with another value than the saved one count, so the rest of the link stays as it is. */
export function readDraft(draft: Draft, link: ShareLink | undefined, now: Date): { changes: LinkChanges; problems: Problems } {
	const saved = savedValues(link);
	const changes: LinkChanges = {};
	const problems: Problems = {};
	if (draft.password) changes.password = draft.password;
	else if (draft.removePassword) changes.password = '';

	const limit = draft.limit?.trim() ?? saved.limit;
	if (limit !== saved.limit) {
		if (!limit) changes.maxDownloads = null;
		else if (/^\d{1,15}$/.test(limit) && Number(limit) > 0) changes.maxDownloads = BigInt(limit);
		else problems.limit = 'Wpisz liczbę całkowitą większą od zera.';
	}

	const day = draft.day ?? saved.day;
	if (day !== saved.day) {
		if (!day) changes.expiresAt = null;
		else if (endOf(day) > now) changes.expiresAt = endOf(day);
		else problems.day = 'Wybierz dzisiejszy lub późniejszy dzień.';
	}

	const address = draft.address?.trim().toLowerCase() ?? saved.address;
	if (address !== saved.address) {
		if (isValidAddress(address)) changes.slug = address;
		else problems.address = 'Od 3 do 64 znaków: małe litery bez polskich znaków, cyfry i myślniki w środku.';
	}
	return { changes, problems };
}
