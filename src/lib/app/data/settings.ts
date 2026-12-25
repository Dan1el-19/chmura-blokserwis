import { create } from '@bufbuild/protobuf';
import { queryOptions } from '@tanstack/svelte-query';
import { storageSettings } from '#lib/api.js';
import {
	GetDirectUploadStatusRequestSchema,
	GetStorageSettingsRequestSchema,
	GetUploadLimitsRequestSchema,
	type StorageSettings
} from '#lib/gen/unisourcecfl/storage/v1/storage_pb.js';
import type { Account } from '../auth/session.svelte.js';
import { keys } from './keys.js';

const LIMITS_FRESH_MS = 15 * 60_000;
const SERVER_CHECK_MS = 30_000;

/** What this account may send, and whether it may change that. */
export function limitsOptions(account: Account) {
	return queryOptions({
		queryKey: keys.limits(account),
		queryFn: ({ signal }) => storageSettings.getUploadLimits(create(GetUploadLimitsRequestSchema), { signal }),
		staleTime: LIMITS_FRESH_MS
	});
}

/** Whether a file can now go straight to the server with RustFS, which is not always on. An error means it is not known. */
export function directUploadOptions(account: Account) {
	return queryOptions({
		queryKey: keys.directUpload(account),
		queryFn: async ({ signal }) =>
			(await storageSettings.getDirectUploadStatus(create(GetDirectUploadStatusRequestSchema), { signal })).available,
		staleTime: 0,
		refetchInterval: SERVER_CHECK_MS,
		retry: false
	});
}

/** Only for accounts that may change the limits; the server refuses others. */
export function storageSettingsOptions(account: Account) {
	return queryOptions({
		queryKey: keys.storageSettings(account),
		queryFn: async ({ signal }): Promise<StorageSettings> => {
			const { settings } = await storageSettings.getStorageSettings(create(GetStorageSettingsRequestSchema), { signal });
			if (!settings) throw new Error('Nie udało się wczytać ustawień.');
			return settings;
		}
	});
}
