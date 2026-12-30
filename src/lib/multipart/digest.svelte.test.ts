import { expect, it } from 'vitest';
import { buildMultipartFingerprintJson, MULTIPART_PART_BYTES } from './protocol.js';
import { calculateMultipartManifest } from './digest.js';
import { calculateMd5InChunks } from '../checksum.js';

async function sha256Hex(bytes: Uint8Array): Promise<string> {
	const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes.slice().buffer));
	return Array.from(digest, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

it('hashes each part in the worker and returns the protocol fingerprint and transport MD5', async () => {
	const progress: number[] = [];
	const file = new File(['hello'], 'hello.txt', { lastModified: 1 });
	const manifest = await calculateMultipartManifest(file, {
		onProgress: (percent) => progress.push(percent)
	});
	const part = manifest.parts[0]!;
	const expectedFingerprintJson = buildMultipartFingerprintJson(
		file.size,
		MULTIPART_PART_BYTES,
		manifest.parts
	);

	expect(part).toMatchObject({
		partNumber: 1,
		sizeBytes: 5,
		sha256Hex: '2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824',
		md5Base64: 'XUFAKrxLKna5cZ2REBfFkg=='
	});
	expect(manifest.fingerprintHex).toBe(
		await sha256Hex(new TextEncoder().encode(expectedFingerprintJson))
	);
	expect(progress.at(-1)).toBe(100);
});

it('hashes the whole file across its parts', async () => {
	const bytes = new Uint8Array(MULTIPART_PART_BYTES + 5).fill(7);
	const manifest = await calculateMultipartManifest(new File([bytes], 'large.bin'));

	expect(manifest.parts).toHaveLength(2);
	expect(manifest.contentSha256Hex).toBe(await sha256Hex(bytes));
	expect(manifest.contentMd5Base64).toBe(await calculateMd5InChunks(new Blob([bytes])));
});

it('hashes only the parts, several at once, with the same result', async () => {
	const bytes = new Uint8Array(4 * MULTIPART_PART_BYTES + 5).map((_, index) => index % 251);
	const file = new File([bytes], 'large.bin');
	const progress: number[] = [];
	const whole = await calculateMultipartManifest(file);
	const manifest = await calculateMultipartManifest(file, { partsOnly: true, onProgress: (percent) => progress.push(percent) });

	expect(manifest.parts).toEqual(whole.parts);
	expect(manifest.fingerprintHex).toBe(whole.fingerprintHex);
	expect(manifest.contentSha256Hex).toBeUndefined();
	expect(progress).toEqual(progress.toSorted((a, b) => a - b));
	expect(progress.at(-1)).toBe(100);
});

it('stops all parts when hashing is aborted', async () => {
	const controller = new AbortController();
	const file = new File([new Uint8Array(3 * MULTIPART_PART_BYTES)], 'large.bin');
	await expect(
		calculateMultipartManifest(file, { partsOnly: true, signal: controller.signal, onProgress: () => controller.abort() })
	).rejects.toMatchObject({ name: 'AbortError' });
});

it('aborts worker hashing before starting another part', async () => {
	const controller = new AbortController();
	const bytes = new Uint8Array(3 * 1024 * 1024);
	const file = new File([bytes], 'large.bin');
	await expect(
		calculateMultipartManifest(file, {
			signal: controller.signal,
			onProgress: () => controller.abort()
		})
	).rejects.toMatchObject({ name: 'AbortError' });
});
