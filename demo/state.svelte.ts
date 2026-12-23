const BASE = 'https://demo.local';
class Page {
	url = $state.raw(new URL('/', BASE));
	state = $state.raw<Record<string, unknown>>({});
	shallow = $state.raw<{ url: URL } | undefined>();
	params = {};
}
export const page = new Page();

type Entry = { url: URL; state: Record<string, unknown>; shallow?: { url: URL }; y: number };
const stack: Entry[] = [{ url: page.url, state: {}, y: 0 }];
let at = 0;
type After = (n: { type: string; from: unknown; to: unknown }) => void;
export const after = new Set<After>();
const push = () => { try { history.pushState({ at }, ''); } catch { /* the frame may forbid it */ } };
try { history.replaceState({ at: 0 }, ''); } catch { /* as above */ }

async function show(entry: Entry, type: string, y: number | undefined) {
	const moved = entry.url.href !== page.url.href;
	page.url = entry.url;
	page.state = entry.state;
	page.shallow = entry.shallow;
	if (!moved && type !== 'popstate') return;
	await Promise.resolve();
	for (const run of after) run({ type, from: null, to: { url: entry.url } });
	if (y !== undefined) requestAnimationFrame(() => scrollTo(0, y));
}
export function goto(href: string | URL, { replace = false, replaceState = replace, reset = true, shallow = false, state = {} }: { replace?: boolean; replaceState?: boolean; reset?: boolean; shallow?: boolean; state?: Record<string, unknown> } = {}, type = 'goto') {
	stack[at].y = scrollY;
	const url = new URL(href, page.shallow?.url ?? page.url);
	const entry: Entry = shallow ? { url: stack[at].url, shallow: { url }, state, y: scrollY } : { url, state, y: 0 };
	if (replaceState) stack[at] = entry;
	else {
		at++;
		stack.splice(at, Infinity, entry);
		push();
	}
	return show(entry, type, reset && !shallow ? 0 : undefined);
}
addEventListener('popstate', (event) => {
	stack[at].y = scrollY;
	const next = (event.state as { at?: number } | null)?.at ?? 0;
	if (!stack[next]) return;
	at = next;
	void show(stack[at], 'popstate', stack[at].y);
});
document.addEventListener('click', (event) => {
	const link = (event.target as Element).closest?.('a[href]');
	if (!link || event.defaultPrevented || event.ctrlKey || event.metaKey) return;
	event.preventDefault();
	const href = link.getAttribute('href')!;
	if (href.startsWith('/')) void goto(href, {}, 'link');
});
