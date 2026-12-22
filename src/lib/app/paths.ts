export type View = 'shared' | 'personal';

const PATHS: Record<View, string> = { shared: '/', personal: '/personal' };

export function viewHref(view: View, folderId = ''): string {
	return folderId ? `${PATHS[view]}?folder=${encodeURIComponent(folderId)}` : PATHS[view];
}

export function currentView(pathname: string): View {
	return pathname === PATHS.personal ? 'personal' : 'shared';
}
