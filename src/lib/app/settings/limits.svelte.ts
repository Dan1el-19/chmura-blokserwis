import { createContext } from 'svelte';
import type { StorageSettings } from '#lib/gen/unisourcecfl/storage/v1/storage_pb.js';
import { MAX_MULTIPART_FILE_BYTES } from '#lib/multipart/protocol.js';
import { formatStorageAmount, parseStorageAmount, type StorageUnit } from '#lib/storage-settings.js';

export type LimitField = 'r2LimitBytes' | 'rustfsLimitBytes' | 'maxUploadBytes';

export const UNITS: Record<LimitField, StorageUnit> = { r2LimitBytes: 'GB', rustfsLimitBytes: 'GB', maxUploadBytes: 'MB' };

/** The highest value the server takes. */
export function highest(settings: StorageSettings, field: LimitField): bigint {
	if (field === 'r2LimitBytes') return settings.r2MaxCapacityBytes;
	return field === 'rustfsLimitBytes' ? settings.rustfsMaxCapacityBytes : BigInt(MAX_MULTIPART_FILE_BYTES);
}

/** The exact value the way a field shows it. */
export function shown(settings: StorageSettings, field: LimitField): string {
	return formatStorageAmount(settings[field], UNITS[field]).replace('.', ',');
}

/** The text as bytes, or nothing when it is not a number within the limits. */
export function parseLimit(settings: StorageSettings, field: LimitField, text: string): bigint | null {
	return parseStorageAmount(text.replace(/\s/g, '').replace(',', '.'), UNITS[field], highest(settings, field));
}

/** Changed limits that wait for saving; they outlive the page, so a look at the files does not lose them. */
export class LimitsDraft {
	texts = $state.raw<Partial<Record<LimitField, string>>>({});
	/** The version of the settings the person was looking at. */
	#revision: bigint | undefined;

	/** The version to save against: a newer one from someone else must not be overwritten unseen. */
	revisionOf(settings: StorageSettings): bigint {
		return this.#revision ?? settings.revision;
	}

	set(settings: StorageSettings, field: LimitField, text: string): void {
		this.#revision ??= settings.revision;
		this.texts = { ...this.texts, [field]: text };
	}

	clear(): void {
		this.#revision = undefined;
		this.texts = {};
	}
}

export const [getLimitsDraft, setLimitsDraft] = createContext<LimitsDraft>();
