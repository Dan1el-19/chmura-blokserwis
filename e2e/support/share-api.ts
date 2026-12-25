import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';

/**
 * The public part of the API for tests of the client page. The page asks it from the server, so a test cannot answer
 * for it in the browser. Every test puts its own link here; all names and passwords are made up.
 */
export type FakeNode = { id: string; name: string; type?: string; content?: string; children?: FakeNode[] };
export type FakeLink = {
	root: FakeNode;
	password?: string;
	maxDownloads?: number;
	/** Answers with this status instead, like a broken or closed link. */
	status?: number;
	code?: string;
	/** Milliseconds before the answer about a file, by its number. */
	delay?: Record<string, number>;
};
type Kept = FakeLink & { grants: Set<string>; downloads: Set<string>; visits: number; unlocks: number };

const PAGE_SIZE = 50;
const KINDS: Record<string, string> = { 'application/pdf': 'PDF', 'image/svg+xml': 'IMAGE', 'text/plain': 'TEXT' };
const links = new Map<string, Kept>();

const all = (node: FakeNode): FakeNode[] => [node, ...(node.children ?? []).flatMap(all)];
const size = (node: FakeNode) => Buffer.byteLength(node.content ?? '', 'base64');

function pathTo(node: FakeNode, id: string): FakeNode[] | undefined {
	if (node.id === id) return [node];
	for (const child of node.children ?? []) {
		const path = pathTo(child, id);
		if (path) return [node, ...path];
	}
}

async function body(request: IncomingMessage) {
	let text = '';
	for await (const chunk of request) text += chunk;
	return text ? JSON.parse(text) : {};
}

function json(response: ServerResponse, value: unknown, status = 200) {
	response.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(value));
}

async function answer(request: IncomingMessage, response: ServerResponse) {
	const url = new URL(request.url!, 'http://localhost');
	const [area, address, action = ''] = url.pathname.replace('/public/shares/', '/share/').split('/').slice(1);

	if (area === 'test') {
		if (request.method === 'PUT') {
			const kept = links.get(address) ?? { grants: new Set(), downloads: new Set(), visits: 0, unlocks: 0 };
			links.set(address, { ...kept, status: undefined, code: undefined, ...(await body(request)) });
		} else if (request.method === 'DELETE') links.get(address)!.grants.clear();
		const { visits, unlocks, downloads } = links.get(address)!;
		return json(response, { visits, unlocks, downloads: [...downloads] });
	}

	const link = links.get(address);
	if (area === 'content') {
		const node = all(link!.root).find(({ id }) => id === action)!;
		return response
			.writeHead(200, {
				'Content-Type': node.type ?? 'application/octet-stream',
				'Access-Control-Allow-Origin': '*',
				'Access-Control-Allow-Headers': 'range',
				...(url.searchParams.has('download') && { 'Content-Disposition': 'attachment' })
			})
			.end(request.method === 'OPTIONS' ? undefined : Buffer.from(node.content ?? '', 'base64'));
	}
	if (area !== 'share') return json(response, {}, 404);
	if (!link || link.status) return json(response, { code: link?.code }, link?.status ?? 404);

	const locked = link.password !== undefined && !link.grants.has(String(request.headers['x-share-grant']));
	const limits = { maxDownloads: link.maxDownloads ?? null, downloadCount: link.downloads.size, viewCount: link.visits };
	const limitReached = link.maxDownloads !== undefined && link.downloads.size >= link.maxDownloads;

	if (action === 'visit') {
		link.visits++;
		return json(response, { viewCount: link.visits });
	}
	if (action === 'unlock') {
		link.unlocks++;
		if (link.unlocks > 10) return json(response, {}, 429);
		if ((await body(request)).password !== link.password) return json(response, { ok: false }, 401);
		const grant = crypto.randomUUID();
		link.grants.add(grant);
		return json(response, { ok: true, grant, expiresAt: new Date(Date.now() + 3_600_000).toISOString() });
	}

	const fileId = url.searchParams.get('file');
	if (locked && (action || fileId)) return json(response, {}, 401);

	if (action === 'folder') {
		const path = pathTo(link.root, url.searchParams.get('folder') ?? link.root.id);
		if (!path?.at(-1)!.children) return json(response, {}, 404);
		const from = Number(url.searchParams.get('pageToken') ?? 0);
		const children = path.at(-1)!.children!;
		return json(response, {
			folder: limits,
			entries: children.slice(from, from + PAGE_SIZE).map((node) => ({
				id: node.id,
				name: node.name,
				kind: node.children ? 'FOLDER' : 'FILE',
				sizeBytes: node.children ? null : size(node)
			})),
			breadcrumbs: path.map(({ id, name }) => ({ id, name })),
			nextPageToken: from + PAGE_SIZE < children.length ? String(from + PAGE_SIZE) : ''
		});
	}

	const node = fileId ? all(link.root).find(({ id }) => id === fileId) : link.root;
	if (!node) return json(response, {}, 404);
	const content = `http://localhost:${PORT}/content/${address}/${node.id}`;
	if (action === 'download') {
		const requestId = String(request.headers['x-request-id']);
		if (limitReached && !link.downloads.has(requestId)) return json(response, {}, 410);
		link.downloads.add(requestId);
		return response.writeHead(302, { Location: `${content}?download` }).end();
	}
	if (node.children) return json(response, { ...limits, kind: 'FOLDER', name: node.name, requiresPassword: locked });
	await new Promise((resolve) => setTimeout(resolve, link.delay?.[node.id] ?? 0));
	const mediaKind = KINDS[node.type ?? ''];
	json(response, {
		...limits,
		name: node.name,
		sizeBytes: size(node),
		requiresPassword: locked,
		preview:
			mediaKind && !locked && !limitReached
				? { url: content, mediaKind, contentId: node.id, expiresAt: new Date(Date.now() + 300_000).toISOString() }
				: null
	});
}

const PORT = Number(process.env.SHARE_API_PORT ?? 8787);

createServer((request, response) => {
	answer(request, response).catch((error) => json(response, { error: String(error) }, 500));
}).listen(PORT);
