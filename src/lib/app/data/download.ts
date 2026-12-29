import { create } from '@bufbuild/protobuf';
import { catalog } from '#lib/api.js';
import { EntryKind, GetDownloadRequestSchema, type Entry } from '#lib/gen/unisourcecfl/catalog/v1/catalog_pb.js';
import { homeNetwork } from '#lib/home-network.js';
import { storageErrorMessage } from '#lib/storage-error.js';

const AT_ONCE = 4;
const FRAME_LIFE_MS = 60_000;

/** The server answers with an attachment, so the page stays where it is. */
function save(url: string, name: string, alone: boolean): void {
	if (alone) {
		const link = document.createElement('a');
		link.href = url;
		link.download = name;
		link.rel = 'noopener';
		link.click();
		return;
	}
	// Following several links in a row, the browser drops all but the last; frames load side by side.
	const frame = document.createElement('iframe');
	frame.hidden = true;
	frame.src = url;
	document.body.appendChild(frame);
	setTimeout(() => frame.remove(), FRAME_LIFE_MS);
}

/** Folders cannot be downloaded; they are only counted. `error` is the first reason for a failure. */
export async function download(
	entries: Entry[]
): Promise<{ started: number; failed: Entry[]; folders: number; error?: unknown }> {
	const files = entries.filter((entry) => entry.kind !== EntryKind.FOLDER);
	const failed: Entry[] = [];
	let error: unknown;
	const waiting = files.values();
	await homeNetwork.check();
	const work = async () => {
		for (const file of waiting) {
			try {
				const { url } = await catalog.getDownload(
					create(GetDownloadRequestSchema, { spaceId: file.spaceId, entryId: file.id })
				);
				save(homeNetwork.address(url), file.name, files.length === 1);
			} catch (cause) {
				error ??= cause;
				failed.push(file);
			}
		}
	};
	await Promise.all(Array.from({ length: AT_ONCE }, work));
	return { started: files.length - failed.length, failed, folders: entries.length - files.length, error };
}

export function downloadMessage({ started, failed, folders, error }: Awaited<ReturnType<typeof download>>): string {
	const parts = [];
	if (started) parts.push(`Pobieranie: ${started}`);
	if (failed.length) parts.push(`Nie udało się pobrać: ${failed.length}`, storageErrorMessage(error).replace(/\.$/, ''));
	if (folders) parts.push('Folderów nie da się pobrać');
	return parts.length > 1 ? `${parts.join('. ')}.` : parts.join('');
}
