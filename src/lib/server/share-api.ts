import type { Closed, OpenFolder, Share, SharedItem, SharedPreview } from '#lib/share.js';
import { shareApiHeaders, shareApiUrl } from './share-proxy.js';

/** One link as seen by one visitor. */
export type Visitor = { address: string; grant?: string; fetch: typeof globalThis.fetch };

const JSON_HEADERS = { 'Content-Type': 'application/json' };
/** The API gives 50 entries at a time; this many parts are joined, so that folders come before files. */
const PARTS_AT_ONCE = 20;

type Limits = { maxDownloads: number | null; downloadCount: number };
type Info = Limits & {
	kind?: 'FOLDER';
	name: string;
	sizeBytes: number;
	requiresPassword: boolean;
	preview: { url: string; expiresAt: string; mediaKind: SharedPreview['kind']; contentId: string } | null;
};
type Folder = { folder: Limits; entries: SharedItem[]; breadcrumbs: { id: string; name: string }[]; nextPageToken: string };

const limitReached = ({ maxDownloads, downloadCount }: Limits) => maxDownloads !== null && downloadCount >= maxDownloads;

/** Anything else would leave the path of the link in the API. */
const isAddress = (address: string) => /^[\w-]{1,128}$/.test(address);

/** The home server that holds the file does not answer, which is not a failure. */
export async function isServerOff(response: Response): Promise<boolean> {
	if (response.status !== 503) return false;
	const body = (await response.json().catch(() => null)) as { code?: string } | null;
	return body?.code === 'SERVER_OFF';
}

async function read<T>({ address, grant, fetch }: Visitor, suffix: string, query: Record<string, string | undefined>): Promise<T | Closed> {
	if (!isAddress(address)) return { state: 'gone' };
	const url = shareApiUrl(address, suffix);
	for (const [key, value] of Object.entries(query)) if (value) url.searchParams.set(key, value);
	try {
		const response = await fetch(url, { cache: 'no-store', headers: shareApiHeaders(grant) });
		if (response.ok) return (await response.json()) as T;
		if (response.status === 401) return { state: 'locked' };
		if (await isServerOff(response)) return { state: 'off' };
		return { state: response.status === 404 || response.status === 400 ? 'gone' : 'unavailable' };
	} catch {
		return { state: 'unavailable' };
	}
}

export async function readShare(visitor: Visitor, file?: string): Promise<Share> {
	const info = await read<Info>(visitor, '', { file });
	if ('state' in info) return info;
	if (info.requiresPassword) return { state: 'locked' };
	if (info.kind === 'FOLDER') return { state: 'folder' };
	const { name, sizeBytes, preview } = info;
	return {
		state: 'file',
		name,
		sizeBytes,
		limitReached: limitReached(info),
		preview: preview && {
			kind: preview.mediaKind,
			url: preview.url,
			contentId: preview.contentId,
			expiresAt: preview.expiresAt
		}
	};
}

export async function readFolder(visitor: Visitor, folder?: string, after = ''): Promise<OpenFolder> {
	const items: SharedItem[] = [];
	let next = after;
	for (let part = 1; ; part++) {
		const page = await read<Folder>(visitor, '/folder', { folder, pageToken: next });
		if ('state' in page) return page;
		items.push(...page.entries.map(({ id, name, kind, sizeBytes }) => ({ id, name, kind, sizeBytes })));
		next = page.nextPageToken;
		if (!next || part === PARTS_AT_ONCE)
			return { state: 'folder', path: page.breadcrumbs, items, next, limitReached: limitReached(page.folder) };
	}
}

/** Asked after a download. A failure says nothing about the limit, so it counts as no. */
export async function readLimitReached(visitor: Visitor): Promise<boolean> {
	const info = await read<Info>(visitor, '', {});
	return !('state' in info) && limitReached(info);
}

/** An access that comes without a grant means the link has lost its password in the meantime. */
export async function unlockShare(
	{ address, fetch }: Visitor,
	password: string
): Promise<{ grant?: string; expiresAt?: string } | 'wrong' | 'wait' | 'failed'> {
	if (!isAddress(address)) return 'failed';
	try {
		const response = await fetch(shareApiUrl(address, '/unlock'), {
			method: 'POST',
			cache: 'no-store',
			headers: JSON_HEADERS,
			body: JSON.stringify({ password, requestId: crypto.randomUUID() })
		});
		if (response.status === 429) return 'wait';
		if (response.status === 401 || response.status === 400) return 'wrong';
		if (!response.ok) return 'failed';
		const { grant, expiresAt } = (await response.json()) as { grant?: string; expiresAt?: string };
		return { grant, expiresAt };
	} catch {
		return 'failed';
	}
}

/** Only a counter depends on it, so a failure stays silent. */
export async function recordVisit({ address, fetch }: Visitor, viewId: string): Promise<void> {
	if (!isAddress(address)) return;
	await fetch(shareApiUrl(address, '/visit'), {
		method: 'POST',
		headers: JSON_HEADERS,
		body: JSON.stringify({ viewId })
	}).catch(() => {});
}
