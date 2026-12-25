import type { BrowserMediaKind } from './media-preview.js';

/** What the client page shows; the server prepares it. */
export type SharedPreview = { kind: BrowserMediaKind; url: string; contentId: string; expiresAt: string };
export type SharedFile = { name: string; sizeBytes: number; preview: SharedPreview | null; limitReached: boolean };
export type SharedItem = { id: string; name: string; kind: 'FILE' | 'FOLDER'; sizeBytes: number | null };
export type SharedFolder = {
	/** From the shared folder down to the open one. */
	path: { id: string; name: string }[];
	items: SharedItem[];
	/** Where the next part of a very long folder starts. */
	next: string;
	limitReached: boolean;
};
/**
 * `gone` covers links that never existed, so nobody learns which addresses were used.
 * `off` is a file on the home server while that server is off.
 */
export type Closed = { state: 'gone' } | { state: 'locked' } | { state: 'off' } | { state: 'unavailable' };
export type Share = Closed | ({ state: 'file' } & SharedFile) | { state: 'folder' };
export type OpenFolder = Closed | ({ state: 'folder' } & SharedFolder);
