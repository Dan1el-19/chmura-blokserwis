import type { Account } from '../auth/session.svelte.js';
import type { EntriesQuery, SearchQuery } from './catalog.js';

const all = (account: Account) => ['cloud', account.userId, account.sessionId] as const;
const lists = (account: Account) => [...all(account), 'lists'] as const;

/** Every key starts with the person and session, so one account never reads another's data. */
export const keys = {
	all,
	spaces: (account: Account) => [...all(account), 'spaces'] as const,
	limits: (account: Account) => [...all(account), 'limits'] as const,
	directUpload: (account: Account) => [...all(account), 'direct-upload'] as const,
	storageSettings: (account: Account) => [...all(account), 'storage-settings'] as const,
	/** Everything the admin panel reads from UniSourceGO. */
	admin: (account: Account) => [...all(account), 'admin'] as const,
	application: (account: Account) => [...all(account), 'admin', 'application'] as const,
	users: (account: Account) => [...all(account), 'admin', 'users'] as const,
	allShares: (account: Account) => [...all(account), 'shares'] as const,
	shares: (account: Account, spaceId: string) => [...all(account), 'shares', spaceId] as const,
	allQuotes: (account: Account) => [...all(account), 'quotes'] as const,
	quotes: (account: Account, archived: boolean) => [...all(account), 'quotes', archived] as const,
	/** Every list of files, search results and the trash included. */
	lists,
	entries: (account: Account, query: EntriesQuery) => [...lists(account), 'entries', query] as const,
	/** The lists of all folders of a space, in every order. */
	entriesOf: (account: Account, spaceId: string) => [...lists(account), 'entries', { spaceId }] as const,
	trash: (account: Account, spaceId: string) => [...lists(account), 'trash', spaceId] as const,
	search: (account: Account, query: SearchQuery) => [...lists(account), 'search', query] as const,
	paths: (account: Account) => [...all(account), 'path'] as const,
	path: (account: Account, spaceId: string, folderId: string) =>
		[...all(account), 'path', spaceId, folderId] as const
};
