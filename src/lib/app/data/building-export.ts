import { adminFetch } from '#lib/api.js';

export type ExportFormat = 'xlsx' | 'csv';

const LINK_LIFE_MS = 60_000;

/** The day where the person is, not in UTC. */
function today(): string {
	const now = new Date();
	return [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((part) => String(part).padStart(2, '0')).join('-');
}

/** Saves the file on this device and says how many buildings have codes the server could not read. */
export async function exportBuildings(format: ExportFormat): Promise<number> {
	const response = await adminFetch('buildings/export', { method: 'POST', body: { format } });
	const url = URL.createObjectURL(await response.blob());
	const link = document.createElement('a');
	link.href = url;
	link.download = `budynki-${today()}.${format}`;
	link.click();
	// The codes do not stay in the memory of the page longer than the browser needs to save them.
	setTimeout(() => URL.revokeObjectURL(url), LINK_LIFE_MS);
	return Number(response.headers.get('X-Unreadable-Buildings') ?? 0);
}
