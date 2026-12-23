import { create } from '@bufbuild/protobuf';
import { timestampDate } from '@bufbuild/protobuf/wkt';
import { catalog } from '#lib/api.js';
import { GetPreviewRequestSchema, PreviewMediaKind, type Entry } from '#lib/gen/unisourcecfl/catalog/v1/catalog_pb.js';
import type { BrowserMediaKind } from '#lib/media-preview.js';
import { storageErrorMessage } from '#lib/storage-error.js';

/** An address where the content can be read for a few minutes. */
export type Preview = { kind: BrowserMediaKind; url: string; contentId: string; expiresAt?: string };

const KINDS: Partial<Record<PreviewMediaKind, BrowserMediaKind>> = {
	[PreviewMediaKind.IMAGE]: 'IMAGE',
	[PreviewMediaKind.AUDIO]: 'AUDIO',
	[PreviewMediaKind.VIDEO]: 'VIDEO',
	[PreviewMediaKind.PDF]: 'PDF',
	[PreviewMediaKind.TEXT]: 'TEXT'
};

/** Fails with a message to show. */
export async function loadPreview(file: Entry, signal: AbortSignal): Promise<Preview | null> {
	try {
		const { mediaKind, url, contentId, expiresAt } = await catalog.getPreview(
			create(GetPreviewRequestSchema, { spaceId: file.spaceId, entryId: file.id }),
			{ signal }
		);
		const kind = KINDS[mediaKind];
		return kind ? { kind, url, contentId, expiresAt: expiresAt && timestampDate(expiresAt).toISOString() } : null;
	} catch (cause) {
		throw new Error(storageErrorMessage(cause), { cause });
	}
}
