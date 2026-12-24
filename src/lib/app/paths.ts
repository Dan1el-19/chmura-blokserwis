import type { Quote } from '#lib/gen/unisource/v2/quotes_pb.js';

export type View = 'shared' | 'personal';

export const VIEWS: { view: View; label: string }[] = [
	{ view: 'shared', label: 'Pliki wspólne' },
	{ view: 'personal', label: 'Pliki prywatne' }
];

const PATHS: Record<View, string> = { shared: '/', personal: '/personal' };

export function viewHref(view: View, folderId = ''): string {
	return folderId ? `${PATHS[view]}?folder=${encodeURIComponent(folderId)}` : PATHS[view];
}

/** The current address with another search text; an empty text removes it. */
export function searchHref(url: Pick<URL, 'pathname' | 'search'>, text: string): string {
	const params = new URLSearchParams(url.search);
	if (text) params.set('szukaj', text);
	else params.delete('szukaj');
	return `${url.pathname}${params.size ? `?${params}` : ''}`;
}

export function currentView(pathname: string): View {
	return pathname === PATHS.personal ? 'personal' : 'shared';
}

export const TRASH = '/trash';
export const SETTINGS = '/settings';
export const QUOTES = '/wyceny';
export const ADMIN = '/admin';

/** The address of an admin card, by its `id`. */
export function adminHref(id: string): string {
	return `${ADMIN}/${encodeURIComponent(id)}`;
}

/** `nowa` starts a new quote. */
export function quoteHref(id: string): string {
	return `${QUOTES}/${encodeURIComponent(id)}`;
}

/** Where the content of a quote can be changed. An archived one and one from before the wizard are only for reading. */
export function editQuoteHref(quote: Quote): string | undefined {
	if (quote.archived || quote.draft?.documentSchemaVersion !== 2) return undefined;
	const href = quoteHref(quote.id);
	// An unfinished quote opens at its step, where everything can be changed.
	const finished = quote.currentRevision > 0n || quote.workflow?.stage === 'preview';
	return finished ? `${href}?step=preview&edit=1` : href;
}

export function trashHref(view: View): string {
	return view === 'personal' ? `${TRASH}?pliki=prywatne` : TRASH;
}

export function trashView(url: { searchParams: Pick<URLSearchParams, 'get'> }): View {
	return url.searchParams.get('pliki') === 'prywatne' ? 'personal' : 'shared';
}

export function showsQuotes(pathname: string): boolean {
	return pathname === QUOTES || pathname.startsWith(`${QUOTES}/`);
}

export function showsAdmin(pathname: string): boolean {
	return pathname === ADMIN || pathname.startsWith(`${ADMIN}/`);
}

/** Whether the address shows a list of files, not quotes, the trash, settings or the admin panel. */
export function showsFiles(pathname: string): boolean {
	return pathname !== TRASH && pathname !== SETTINGS && !showsQuotes(pathname) && !showsAdmin(pathname);
}
