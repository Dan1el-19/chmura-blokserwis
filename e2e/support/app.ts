import type { Page } from 'playwright/test';

type FakeEntry = Record<string, unknown> & { id: string; parentId?: string };
type FakeShare = { entryId: string; spaceId: string; share: Record<string, unknown> & { id: string; address: string; revision: number } };
type Body = Record<string, string | undefined> & { items?: { entryId: string; expectedRevision: number }[] };
type Options = {
	path?: string;
	signedIn?: boolean;
	/** Names of organizations the person belongs to. */
	organizations?: string[];
	entries?: object[];
	/** Links, the newest first; made with `share`. */
	shares?: object[];
	/** What lies in the trash, by entry: when it goes away and the folder it came from. */
	trash?: Record<string, { purgeAt?: string; parentNames?: string[] }>;
	/** Milliseconds before the answer to a request. */
	delay?: (method: string, body: Body) => number;
	/** Entries that every bulk change refuses, with the error code. */
	refuse?: Record<string, string>;
	/** Answers to `GetPreview` by entry; the address of a text file is `podglad/<entry>`. */
	previews?: Record<string, { mediaKind: string; url?: string; expiresAt?: string; body?: string }>;
	/** Answers instead of the fake API unless it returns nothing. */
	answer?: (method: string, body: Body) => object | undefined;
};

declare global {
	interface Window {
		clerkCalls: { method: string; params: unknown }[];
	}
}

const PAGE_SIZE = 50;

/** Opens the built app with a fake Clerk and a fake API; every name and address here is made up. */
export async function openApp(page: Page, options: Options = {}): Promise<void> {
	const { path = '/', signedIn = true, organizations = [], entries = [], shares = [], trash = {}, delay, refuse = {}, previews = {}, answer } = options;
	await fakeClerk(page, signedIn, organizations);
	await fakeApi(page, entries as FakeEntry[], shares as FakeShare[], trash, delay, refuse, previews, answer);
	await page.goto(path);
}

/** Accepts the password `dobre-haslo` and the code `123456`; every sign-in is treated as a new device. */
async function fakeClerk(page: Page, signedIn: boolean, organizations: string[]): Promise<void> {
	await page.addInitScript(([initiallySignedIn, organizationMemberships]) => {
		const listeners = new Set<() => void>();
		const calls: Window['clerkCalls'] = (window.clerkCalls = []);
		const record = (method: string, params: unknown) => calls.push({ method, params });
		const fail = (code: string, paramName: string) => Promise.reject({ errors: [{ code, meta: { paramName } }] });
		const session = { id: 'e2e-session', status: 'active', getToken: async () => 'e2e-token' };
		const user = { id: 'e2e-user', organizationMemberships };
		const clerk = {
			user: initiallySignedIn ? user : null,
			session: initiallySignedIn ? session : null,
			load: async () => {},
			addListener(listener: () => void) {
				listeners.add(listener);
				return () => listeners.delete(listener);
			},
			async setActive(params: unknown) {
				record('setActive', params);
				Object.assign(clerk, { user, session });
				listeners.forEach((listener) => listener());
			},
			async signOut() {
				Object.assign(clerk, { user: null, session: null });
				listeners.forEach((listener) => listener());
			},
			async handleRedirectCallback(params: unknown) {
				record('handleRedirectCallback', params);
			},
			client: {
				signIn: {
					async create(params: { password?: string }) {
						record('create', params);
						if (params.password && params.password !== 'dobre-haslo') return fail('form_password_incorrect', 'password');
						return {
							status: params.password ? 'needs_client_trust' : 'needs_first_factor',
							supportedFirstFactors: [{ strategy: 'reset_password_email_code', emailAddressId: 'e1' }],
							supportedSecondFactors: [{ strategy: 'email_code', emailAddressId: 'e1' }]
						};
					},
					prepareFirstFactor: async () => {},
					prepareSecondFactor: async () => {},
					attemptFirstFactor: async () => ({ status: 'complete', createdSessionId: 'e2e-session' }),
					attemptSecondFactor: async ({ code }: { code: string }) =>
						code === '123456'
							? { status: 'complete', createdSessionId: 'e2e-session' }
							: fail('form_code_incorrect', 'code')
				}
			}
		};
		Object.assign(window, { Clerk: clerk });
	}, [signedIn, organizations.map((name) => ({ organization: { id: `org-${name}`, name } }))] as const);
}

const EXTENSIONS: Record<string, string> = { CATALOG_FILE_TYPE_IMAGE: 'jpg', CATALOG_FILE_TYPE_PDF: 'pdf' };
const SORT_FIELDS: Record<string, string> = {
	CATALOG_SORT_BY_CREATED_AT: 'createdAt',
	CATALOG_SORT_BY_MODIFIED_AT: 'modifiedAt',
	CATALOG_SORT_BY_SIZE: 'sizeBytes'
};

/** Folders first, then the requested order, type and page, like the real API. */
function arrange(entries: FakeEntry[], body: Body): { items: FakeEntry[]; nextPageToken: string } {
	const extension = EXTENSIONS[body.fileType ?? ''];
	const field = SORT_FIELDS[body.sortBy ?? ''] ?? 'name';
	const valueOf = (entry: FakeEntry) =>
		field === 'sizeBytes' ? Number(entry.sizeBytes) : field === 'name' ? String(entry.name) : Date.parse(new Date(entry[field] as string).toISOString());
	const sign = body.sortDirection === 'CATALOG_SORT_DIRECTION_DESC' ? -1 : 1;
	const all = entries
		.filter((entry) => entry.kind === 1 || !extension || String(entry.name).endsWith(`.${extension}`))
		.sort((a, b) => {
			if (a.kind !== b.kind) return Number(a.kind) - Number(b.kind);
			const [x, y] = [valueOf(a), valueOf(b)];
			return x === y ? 0 : x > y ? sign : -sign;
		});
	const offset = Number(body.pageToken || 0);
	const next = offset + PAGE_SIZE;
	return { items: all.slice(offset, next), nextPageToken: all.length > next ? String(next) : '' };
}

async function fakeApi(
	page: Page,
	initial: FakeEntry[],
	shares: FakeShare[],
	trash: NonNullable<Options['trash']>,
	delay: Options['delay'],
	refuse: Record<string, string>,
	previews: NonNullable<Options['previews']>,
	answer: Options['answer']
): Promise<void> {
	const entries = initial.map((entry) => ({ ...entry }));
	const trashed = new Set(Object.keys(trash));
	const links = shares.map((item) => ({ ...item, share: { ...item.share } }));
	const uploads = new Map<string, Body>();
	const taken = (entry: { id?: string; spaceId?: unknown; parentId?: string }, name: string) =>
		entries.some(
			(item) =>
				item.id !== entry.id &&
				!trashed.has(item.id) &&
				item.spaceId === entry.spaceId &&
				(item.parentId ?? '') === (entry.parentId ?? '') &&
				item.name === name
		);
	const active = (id: string) => entries.some((item) => item.id === id) && !trashed.has(id);
	/** Answers for every item on its own, and checks revisions like the real API. */
	const bulk = (body: Body, change: (entry: FakeEntry) => void, check: (entry: FakeEntry) => string = () => '') => ({
		results: body.items!.map(({ entryId, expectedRevision }) => {
			const entry = entries.find((item) => item.id === entryId && item.spaceId === body.spaceId);
			const error =
				refuse[entryId] ?? (!entry ? 'NOT_FOUND' : entry.revision !== expectedRevision ? 'REVISION_CONFLICT' : check(entry));
			if (error) return { entryId, success: false, error };
			change(entry!);
			entry!.revision = expectedRevision + 1;
			return { entryId, success: true };
		})
	});
	const pathOf = (entry: FakeEntry): FakeEntry[] => {
		const parent = entries.find((item) => item.id === entry.parentId);
		return parent ? [...pathOf(parent), parent] : [];
	};
	await page.route('http://localhost:8787/**', async (route) => {
		const request = route.request();
		const headers = {
			'access-control-allow-origin': '*',
			'access-control-allow-headers': '*',
			'access-control-allow-methods': 'POST, PUT, OPTIONS',
			'content-type': 'application/json'
		};
		if (request.url().includes('/pobrane/'))
			return route.fulfill({
				headers: { 'content-disposition': 'attachment' },
				contentType: 'application/octet-stream',
				body: 'x'
			});
		if (request.method() === 'GET' && request.url().includes('/podglad/'))
			return route.fulfill({ headers, body: previews[request.url().split('/').at(-1)!].body });
		if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });

		if (request.method() === 'PUT') {
			const wait = delay?.('PUT', {});
			if (wait) await new Promise((resolve) => setTimeout(resolve, wait));
			// The page can close or stop the upload in the meantime.
			return route.fulfill({ status: 200, headers }).catch(() => {});
		}

		const body: Body = request.postDataJSON();
		const reply = (result: object, status = 200) =>
			route.fulfill({ status, headers, body: JSON.stringify(result) });
		const method = request.url().split('/').at(-1)!;
		const wait = delay?.(method, body);
		if (wait) await new Promise((resolve) => setTimeout(resolve, wait));
		const own = answer?.(method, body);
		if (own) return reply(own);
		switch (method) {
			case 'GetMe':
				return reply({});
			case 'GetSpaces':
				return reply({ spaces: [{ id: 'personal', kind: 2 }, { id: 'main', kind: 1 }] });
			case 'GetEntry': {
				const entry = entries.find((item) => item.id === body.entryId && item.spaceId === body.spaceId && !trashed.has(item.id));
				return entry ? reply({ entry }) : reply({ code: 'not_found', message: 'NOT_FOUND' }, 404);
			}
			case 'ListEntries': {
				const all = entries.filter(
					(item) =>
						!trashed.has(item.id) &&
						item.spaceId === body.spaceId &&
						(item.parentId ?? '') === (body.parentId ?? '')
				);
				const { items, nextPageToken } = arrange(all, body);
				return reply({ entries: items, nextPageToken });
			}
			case 'SearchEntries': {
				const all = entries.filter(
					(item) =>
						!trashed.has(item.id) &&
						item.spaceId === body.spaceId &&
						String(item.name).toLowerCase().includes(body.query!.toLowerCase()) &&
						(!body.parentId || pathOf(item).some((parent) => parent.id === body.parentId))
				);
				const { items, nextPageToken } = arrange(all, body);
				return reply({ results: items.map((entry) => ({ entry, path: pathOf(entry) })), nextPageToken });
			}
			case 'RenameEntry': {
				const entry = entries.find((item) => item.id === body.entryId)!;
				if (taken(entry, body.name!)) return reply({ code: 'already_exists', message: 'ALREADY_EXISTS' }, 409);
				Object.assign(entry, { name: body.name, revision: Number(entry.revision) + 1 });
				return reply({ entry });
			}
			case 'CreateFolder': {
				const { spaceId, parentId, name } = body;
				if (taken({ spaceId, parentId }, name!)) return reply({ code: 'already_exists', message: 'ALREADY_EXISTS' }, 409);
				const entry = { ...(folder(name!, { id: `nowy-${name}`, spaceId, parentId, sizeBytes: '0' }) as FakeEntry) };
				entries.push(entry);
				return reply({ entry });
			}
			case 'BulkMoveEntries':
				return reply(
					bulk(body, (entry) =>
						Object.assign(entry, { parentId: body.parentId, spaceId: body.targetSpaceId ?? entry.spaceId })
					)
				);
			case 'BulkTrashEntries':
				return reply(bulk(body, (entry) => trashed.add(entry.id)));
			case 'BulkRestoreEntries':
				return reply(
					bulk(body, (entry) => trashed.delete(entry.id), (entry) =>
						entry.parentId && !active(entry.parentId) ? 'REVISION_CONFLICT' : taken(entry, String(entry.name)) ? 'ALREADY_EXISTS' : ''
					)
				);
			case 'RestoreEntry': {
				const entry = entries.find((item) => item.id === body.entryId)!;
				if (entry.parentId && !active(entry.parentId)) delete entry.parentId;
				if (body.replaceEntryId) {
					const target = entries.find((item) => item.id === body.replaceEntryId)!;
					entries.splice(entries.indexOf(entry), 1);
					trashed.delete(entry.id);
					Object.assign(target, { sizeBytes: entry.sizeBytes, revision: Number(target.revision) + 1 });
					return reply({ entry: target });
				}
				if (taken(entry, body.newName ?? String(entry.name))) return reply({ code: 'already_exists', message: 'ALREADY_EXISTS' }, 409);
				trashed.delete(entry.id);
				Object.assign(entry, { name: body.newName ?? entry.name, revision: Number(entry.revision) + 1 });
				return reply({ entry });
			}
			case 'BulkDeletePermanently': {
				const result = bulk(body, () => {});
				for (const { entryId, success } of result.results)
					if (success) entries.splice(entries.findIndex((item) => item.id === entryId), 1);
				return reply(result);
			}
			case 'ListTrash': {
				const all = entries.filter((item) => trashed.has(item.id) && item.spaceId === body.spaceId);
				const offset = Number(body.pageToken || 0);
				const items = all.slice(offset, offset + PAGE_SIZE).map((entry) => ({
					entry,
					purgeAt: new Date(Date.now() + 29.5 * 86_400_000).toISOString(),
					...trash[entry.id]
				}));
				return reply({ items, nextPageToken: all.length > offset + PAGE_SIZE ? String(offset + PAGE_SIZE) : '' });
			}
			case 'GetUploadLimits':
				return reply({ maxUploadBytes: '100000000' });
			case 'GetDirectUploadStatus':
				return reply({ available: true });
			case 'CreateUpload': {
				if (!body.replaceEntryId && taken(body as { spaceId: string }, body.name!))
					return reply({ code: 'already_exists', message: 'ALREADY_EXISTS' }, 409);
				const id = `wysylka-${uploads.size + 1}`;
				uploads.set(id, body);
				return reply({
					session: { id, state: 1, attemptId: 'a1', storageLocation: 1 },
					target: { url: `http://localhost:8787/cel/${id}`, headers: {} }
				});
			}
			case 'CompleteUpload': {
				const { name, spaceId, parentId, sizeBytes, replaceEntryId } = uploads.get(body.uploadId!)!;
				const replaced = entries.find((entry) => entry.id === replaceEntryId);
				if (replaced) Object.assign(replaced, { sizeBytes, revision: Number(replaced.revision) + 1 });
				else entries.push(file(name!, { id: body.uploadId, spaceId, parentId, sizeBytes }) as FakeEntry);
				return reply({});
			}
			case 'CancelUpload':
				return reply({ session: { id: body.uploadId, state: 5 } });
			case 'GetPreview': {
				const preview = previews[body.entryId!];
				if (!preview) return reply({ code: 'not_found', message: 'NOT_FOUND' }, 404);
				const { mediaKind, url = `http://localhost:8787/podglad/${body.entryId}`, expiresAt } = preview;
				return reply({ url, contentId: body.entryId, mediaKind: `PREVIEW_MEDIA_KIND_${mediaKind}`, expiresAt });
			}
			case 'ListSpaceShares':
				return reply({ shares: links.filter((item) => item.spaceId === body.spaceId), nextPageToken: '' });
			case 'CreateShare': {
				if (links.some((item) => item.share.address === body.slug))
					return reply({ code: 'already_exists', message: 'ALREADY_EXISTS' }, 409);
				const { spaceId, entryId, slug, password, maxDownloads, expiresAt } = body as Record<string, string>;
				const fields = { address: slug, hasPassword: Boolean(password), maxDownloads, expiresAt };
				const created = share(entryId, { id: `link-${links.length + 1}`, ...fields }, { spaceId }) as FakeShare;
				links.unshift(created);
				return reply({ share: created.share });
			}
			case 'UpdateShare': {
				const found = links.find((item) => item.share.id === body.shareId)!;
				if (found.share.revision !== Number(body.expectedRevision)) return reply({ code: 'aborted', message: 'REVISION_CONFLICT' }, 409);
				if (links.some((item) => item !== found && item.share.address === body.slug))
					return reply({ code: 'already_exists', message: 'ALREADY_EXISTS' }, 409);
				for (const path of body.updateMask!.split(',')) {
					if (path === 'slug') found.share.address = body.slug!;
					else if (path === 'password') found.share.hasPassword = Boolean(body.password);
					else if (path === 'maxDownloads') found.share.maxDownloads = body.maxDownloads === '0' ? undefined : body.maxDownloads;
					else found.share[path] = body[path];
				}
				found.share.revision++;
				return reply({ share: found.share });
			}
			case 'DeleteShare':
				links.splice(links.findIndex((item) => item.share.id === body.shareId), 1);
				return reply({});
			case 'GetDownload':
				return reply({ url: `http://localhost:8787/pobrane/${body.entryId}` });
			default:
				throw new Error(`Unexpected request ${request.url()}`);
		}
	});
}

const base = { spaceId: 'main', revision: 1, createdAt: '2026-11-02T09:00:00Z', modifiedAt: '2026-12-02T09:00:00Z' };

export function folder(name: string, fields: object = {}): object {
	return { ...base, id: name, name, kind: 1, sizeBytes: '55000000', ...fields };
}

export function file(name: string, fields: object = {}): object {
	return { ...base, id: name, name, kind: 2, sizeBytes: '5400000', storageLocation: 1, ...fields };
}

/** A link to an entry. */
export function share(entryId: string, fields: object = {}, place: object = {}): object {
	const link = { id: `link-${entryId}`, address: `${entryId}-k7f3q9x2`.toLowerCase(), revision: 1, downloadCount: '0', viewCount: '0' };
	return { spaceId: 'main', entryId, entryKind: 2, share: { ...link, ...fields }, ...place };
}
