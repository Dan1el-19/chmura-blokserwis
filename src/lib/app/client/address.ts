import { resolve } from '$app/paths';

/** The page of a shared link, open at one of its folders or files. */
export function shareHref(address: string, open: { folder?: string; file?: string } = {}) {
	const params = new URLSearchParams();
	if (open.folder) params.set('folder', open.folder);
	if (open.file) params.set('plik', open.file);
	return `${resolve('/s/[address]', { address })}${params.size ? `?${params}` : ''}` as const;
}
