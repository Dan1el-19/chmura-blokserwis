import { UploadMode } from '#lib/gen/unisourcecfl/upload/v1/upload_pb.js';

const keyOf = (userId: string) => `unisource-cloud:${userId}:upload-mode`;

/** Where an administrator's new files go in this browser; for others the server chooses. Files already being sent keep their place. */
export function readUploadMode(userId: string): UploadMode {
	const saved = Number(localStorage.getItem(keyOf(userId)));
	return saved === UploadMode.R2 || saved === UploadMode.RUSTFS ? saved : UploadMode.AUTO;
}

export function saveUploadMode(userId: string, mode: UploadMode): void {
	localStorage.setItem(keyOf(userId), String(mode));
}
