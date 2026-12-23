/* The fakes of the end-to-end tests, without Playwright: requests of the page never leave it. */
import { file, folder, openApp } from '../e2e/support/app.js';
import { FakeQuotes, line, quote } from '../e2e/support/quotes.js';

const text = new TextEncoder();
(globalThis as Record<string, unknown>).Buffer ??= { from: (value: string | Uint8Array) => (typeof value === 'string' ? text.encode(value) : value), byteLength: (value: string) => text.encode(value).length };
for (const name of ['localStorage', 'sessionStorage'] as const)
	try {
		void window[name].length;
	} catch {
		const kept = new Map<string, string>();
		Object.defineProperty(window, name, { value: { getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => void kept.set(key, String(value)), removeItem: (key: string) => void kept.delete(key), clear: () => kept.clear(), length: 0 } });
	}

const routes: { prefix: string; handler: (route: unknown) => unknown }[] = [];
const real = window.fetch.bind(window);
window.fetch = async (input, init) => {
	const request = new Request(input, init);
	const found = routes.find(({ prefix }) => request.url.startsWith(prefix));
	if (!found) return real(input, init);
	const body = new Uint8Array(await request.arrayBuffer());
	await new Promise((resolve) => setTimeout(resolve, 60 + Math.random() * 120));
	return new Promise((resolve, reject) => {
		const route = {
			request: () => ({ url: () => request.url, method: () => request.method, postDataJSON: () => JSON.parse(new TextDecoder().decode(body)), postDataBuffer: () => body }),
			fulfill: async ({ status = 200, headers = {}, body, json, contentType }: { status?: number; headers?: Record<string, string>; body?: BodyInit; json?: unknown; contentType?: string }) =>
				resolve(new Response(status === 204 ? null : json ? JSON.stringify(json) : body, { status, headers: { ...headers, ...(json ? { 'content-type': 'application/json' } : {}), ...(contentType && { 'content-type': contentType }) } }))
		};
		Promise.resolve(found.handler(route)).catch(reject);
	});
};
const page = {
	route: async (pattern: string, handler: (route: unknown) => unknown) => void routes.push({ prefix: pattern.replace(/\*+$/, ''), handler }),
	addInitScript: async (run: (value: unknown) => void, value: unknown) => run(value),
	goto: async () => {}
} as never;

const picture = (from: string, to: string) =>
	`data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600"><defs><linearGradient id="g" x2="1" y2="1"><stop stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient></defs><rect width="800" height="600" fill="url(#g)"/></svg>`)}`;
const names = ['Dach.jpg', 'Elewacja.jpg', 'Garaż.jpg', 'Klatka A.jpg', 'Klatka B.jpg', 'Notatka.txt', 'Oferta.docx', 'Parking.jpg', 'Rzut parteru.dwg', 'Schemat.xlsx', 'Taras.jpg', 'Wejście.jpg', 'Zestawienie.xlsx'];
const entries = [
	folder('Umowy', { id: 'umowy' }),
	folder('Zdjęcia', { id: 'zdjecia' }),
	folder('Aneksy', { id: 'aneksy', parentId: 'umowy' }),
	...['Umowa Klonowa 12.docx', 'Umowa Lipowa 4.docx', 'Warunki.txt'].map((name) => file(name, { parentId: 'umowy' })),
	...['Aneks 1.docx', 'Aneks 2.docx'].map((name) => file(name, { parentId: 'aneksy' })),
	...Array.from({ length: 14 }, (_, i) => file(`Zdjęcie ${i + 10}.jpg`, { parentId: 'zdjecia' })),
	...names.map((name) => file(name)),
	folder('Prywatny folder', { id: 'pf', spaceId: 'personal' }),
	...['Lista zakupów.txt', 'Plan.xlsx'].map((name) => file(name, { spaceId: 'personal' })),
	...['Stary plan.dwg', 'Kopia oferty.docx', 'Szkic.jpg'].map((name) => file(name))
];
const previews = Object.fromEntries((entries as { id: string; name: string }[]).flatMap(({ id, name }, i) =>
	name.endsWith('.jpg') ? [[id, { mediaKind: 'IMAGE', url: picture(['teal', 'steelblue', 'darkorange', 'slategray'][i % 4], ['navy', 'lightblue', 'gold', 'white'][i % 4]) }]] : name.endsWith('.txt') ? [[id, { mediaKind: 'TEXT', body: 'Przykładowa treść do podglądu ruchu.' }]] : []));

export async function install(path = '/') {
	await new FakeQuotes(['Brama wjazdowa', 'Domofony klatka A', 'Kontrola dostępu', 'Monitoring parkingu', 'Szlaban', 'Wideodomofon', 'Zamek do furtki'].map((title, i) =>
		quote(`q${i}`, i % 3 === 1 ? { number: `W/00${i}/2026`, currentRevision: 1n } : {}, { title, client: 'Wspólnota Przykładowa', documentDate: `2026-12-0${i + 1}`, lines: [line('Panel z kamerą', '1', `${900 + i * 731}`), line('Montaż', '2', '180')] }))).install(page);
	await openApp(page, { path, entries, previews, organizations: ['Przykładowa'], trash: { 'Stary plan.dwg': {}, 'Kopia oferty.docx': {}, 'Szkic.jpg': {} } });
}
