import { queryOptions } from '@tanstack/svelte-query';
import { adminRequest } from '#lib/api.js';
import type { Account } from '../auth/session.svelte.js';
import { keys } from './keys.js';

export type Mode = 'normal' | 'local_only' | 'read_only' | 'maintenance';
export type Policy = { mode: Mode; maintenanceMessage: string | null };
export type Flags = { conflicts: boolean; fakturowniaSearch: boolean; historyUndo: boolean };

type Entry = { id: string; revision: number; actorId: string; createdAt: string };
export type PolicyEntry = Entry & { payload: Policy };
export type FlagsEntry = Entry & { flags: Flags };

export type Application = {
	policy: { revision: number; payload: Policy };
	flags: { revision: number; flags: Flags };
	/** The newest first. */
	policyHistory: PolicyEntry[];
	flagsHistory: FlagsEntry[];
};

export type User = {
	userId: string;
	email: string;
	fullName: string;
	role: string;
	status: string;
	lastSeenAt?: string | null;
	appVersion?: string | null;
};

/** How the phone application works now, and who changed it. */
export function applicationOptions(account: Account) {
	return queryOptions({
		queryKey: keys.application(account),
		queryFn: async ({ signal }): Promise<Application> => {
			const [policy, flags, policyHistory, flagsHistory] = await Promise.all([
				adminRequest<Application['policy']>('runtime-config', { signal }),
				adminRequest<Application['flags']>('feature-flags', { signal }),
				adminRequest<{ entries: PolicyEntry[] | null }>('runtime-config/audit', { signal }),
				adminRequest<{ entries: FlagsEntry[] | null }>('feature-flags/audit', { signal })
			]);
			return { policy, flags, policyHistory: policyHistory.entries ?? [], flagsHistory: flagsHistory.entries ?? [] };
		}
	});
}

export function usersOptions(account: Account) {
	return queryOptions({
		queryKey: keys.users(account),
		queryFn: async ({ signal }): Promise<User[]> => (await adminRequest<{ users: User[] }>('users', { signal })).users
	});
}

export const publishPolicy = (payload: Policy, revision: number) =>
	adminRequest('runtime-config', { method: 'PUT', body: payload, revision });
export const publishFlags = (flags: Flags, revision: number) => adminRequest('feature-flags', { method: 'PUT', body: flags, revision });
export const restorePolicy = (targetRevision: number, revision: number) =>
	adminRequest('runtime-config/rollback', { method: 'POST', body: { targetRevision }, revision });
export const restoreFlags = (targetRevision: number, revision: number) =>
	adminRequest('feature-flags/rollback', { method: 'POST', body: { targetRevision }, revision });
