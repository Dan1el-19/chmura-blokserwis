export type View = 'shared' | 'personal';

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
