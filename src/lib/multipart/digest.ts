import { createFileDigester, createPartDigester, type FileDigest, type PartDigest } from './file-digester.js';
import {
	buildMultipartFingerprintJson,
	buildMultipartPartLayout,
	MULTIPART_PART_BYTES,
	type MultipartManifestPart
} from './protocol.js';

export type MultipartDigest = MultipartManifestPart & { md5Base64: string };
export type MultipartManifest = Partial<FileDigest> & {
	sizeBytes: number;
	partSizeBytes: number;
	fingerprintHex: string;
	parts: MultipartDigest[];
};
export type MultipartDigestOptions = {
	signal?: AbortSignal;
	onProgress?: (percent: number) => void;
	/**
	 * Skips the digests of the whole file, which only a transfer straight to R2 needs. They have to be counted from the
	 * first byte to the last, while parts alone can be counted several at a time.
	 */
	partsOnly?: boolean;
};

const PARTS_AT_ONCE = 4;

function bytesToHex(bytes: Uint8Array): string {
	return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function digestInWorker<Digest>(worker: Worker, request: Blob | null, signal?: AbortSignal): Promise<Digest> {
	return new Promise((resolve, reject) => {
		const cleanup = () => {
			worker.removeEventListener('message', onMessage);
			worker.removeEventListener('error', onError);
			signal?.removeEventListener('abort', onAbort);
		};
		const onMessage = (event: MessageEvent<Digest & { error?: string }>) => {
			cleanup();
			if (event.data.error) reject(new Error(event.data.error));
			else resolve(event.data);
		};
		const onError = () => {
			cleanup();
			reject(new Error('Nie udało się obliczyć sumy kontrolnej części.'));
		};
		const onAbort = () => {
			cleanup();
			reject(new DOMException('Weryfikacja pliku została anulowana.', 'AbortError'));
		};
		if (signal?.aborted) {
			onAbort();
			return;
		}
		worker.addEventListener('message', onMessage, { once: true });
		worker.addEventListener('error', onError, { once: true });
		signal?.addEventListener('abort', onAbort, { once: true });
		worker.postMessage(request);
	});
}

export async function calculateMultipartManifest(
	file: Blob,
	options: MultipartDigestOptions = {}
): Promise<MultipartManifest> {
	options.signal?.throwIfAborted();
	const { parts, content } = await (options.partsOnly ? digestParts(file, options) : digestInOrder(file, options));
	const fingerprintJson = buildMultipartFingerprintJson(file.size, MULTIPART_PART_BYTES, parts);
	const fingerprint = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(fingerprintJson));
	options.signal?.throwIfAborted();
	options.onProgress?.(100);
	return {
		sizeBytes: file.size,
		partSizeBytes: MULTIPART_PART_BYTES,
		fingerprintHex: bytesToHex(new Uint8Array(fingerprint)),
		...content,
		parts
	};
}

function partOf(file: Blob, part: { partNumber: number; sizeBytes: number }): Blob {
	const start = (part.partNumber - 1) * MULTIPART_PART_BYTES;
	const blob = file.slice(start, start + part.sizeBytes);
	if (blob.size !== part.sizeBytes) throw new Error('Nie udało się odczytać pełnej części pliku.');
	return blob;
}

async function digestParts(file: Blob, options: MultipartDigestOptions): Promise<{ parts: MultipartDigest[]; content?: undefined }> {
	const layout = buildMultipartPartLayout(file.size);
	const parts: MultipartDigest[] = [];
	const waiting = layout.values();
	let completedBytes = 0;
	// The first failure stops the others too.
	const failed = new AbortController();
	const signal = options.signal ? AbortSignal.any([options.signal, failed.signal]) : failed.signal;
	const run = async () => {
		const worker = typeof Worker === 'undefined'
			? undefined
			: new Worker(new URL('./part-digest.worker.ts', import.meta.url), { type: 'module' });
		try {
			const local = worker ? undefined : await createPartDigester();
			for (const part of waiting) {
				signal.throwIfAborted();
				const blob = partOf(file, part);
				const digest = worker ? await digestInWorker<PartDigest>(worker, blob, signal) : await local!(blob);
				signal.throwIfAborted();
				parts[part.partNumber - 1] = { ...part, ...digest };
				completedBytes += part.sizeBytes;
				options.onProgress?.(Math.floor((completedBytes / file.size) * 100));
			}
		} catch (error) {
			failed.abort(error);
			throw error;
		} finally {
			worker?.terminate();
		}
	};
	const cores = globalThis.navigator?.hardwareConcurrency || 2;
	await Promise.all(Array.from({ length: Math.min(PARTS_AT_ONCE, cores, layout.length) }, run));
	return { parts };
}

async function digestInOrder(file: Blob, options: MultipartDigestOptions): Promise<{ parts: MultipartDigest[]; content: FileDigest }> {
	const layout = buildMultipartPartLayout(file.size);
	const worker = typeof Worker === 'undefined'
		? undefined
		: new Worker(new URL('./digest.worker.ts', import.meta.url), { type: 'module' });
	const local = worker ? undefined : await createFileDigester();
	const parts: MultipartDigest[] = [];
	let completedBytes = 0;
	try {
		for (const part of layout) {
			options.signal?.throwIfAborted();
			const blob = partOf(file, part);
			const digest = worker
				? await digestInWorker<PartDigest>(worker, blob, options.signal)
				: await local!.part(blob);
			options.signal?.throwIfAborted();
			parts.push({ ...part, ...digest });
			completedBytes += part.sizeBytes;
			options.onProgress?.(Math.floor((completedBytes / file.size) * 100));
		}
		const content = worker
			? await digestInWorker<FileDigest>(worker, null, options.signal)
			: local!.finish();
		return { parts, content };
	} finally {
		worker?.terminate();
	}
}
