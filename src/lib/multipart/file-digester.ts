import { createMD5, createSHA256 } from 'hash-wasm';

export type PartDigest = { sha256Hex: string; md5Base64: string };
export type FileDigest = { contentSha256Hex: string; contentMd5Base64: string };

function bytesToHex(bytes: Uint8Array): string {
	return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function bytesToBase64(bytes: Uint8Array): string {
	return btoa(String.fromCharCode(...bytes));
}

/** Hashes one part on its own, so parts can go in any order and at the same time. */
export async function createPartDigester() {
	const md5 = await createMD5();
	return async (blob: Blob): Promise<PartDigest> => {
		const buffer = await blob.arrayBuffer();
		const sha256 = await crypto.subtle.digest('SHA-256', buffer);
		return {
			sha256Hex: bytesToHex(new Uint8Array(sha256)),
			md5Base64: bytesToBase64(md5.init().update(new Uint8Array(buffer)).digest('binary'))
		};
	};
}

/** Hashes a file part by part, and the whole file from the same single read. */
export async function createFileDigester() {
	const [partMd5, fileMd5, fileSha256] = await Promise.all([createMD5(), createMD5(), createSHA256()]);
	fileMd5.init();
	fileSha256.init();
	return {
		/** Parts must come in file order. */
		async part(blob: Blob): Promise<PartDigest> {
			const buffer = await blob.arrayBuffer();
			const bytes = new Uint8Array(buffer);
			fileMd5.update(bytes);
			fileSha256.update(bytes);
			const sha256 = await crypto.subtle.digest('SHA-256', buffer);
			return {
				sha256Hex: bytesToHex(new Uint8Array(sha256)),
				md5Base64: bytesToBase64(partMd5.init().update(bytes).digest('binary'))
			};
		},
		finish(): FileDigest {
			return {
				contentSha256Hex: fileSha256.digest(),
				contentMd5Base64: bytesToBase64(fileMd5.digest('binary'))
			};
		}
	};
}
