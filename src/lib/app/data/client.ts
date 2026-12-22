import { Code, ConnectError } from '@connectrpc/connect';
import { QueryClient } from '@tanstack/svelte-query';
import { FolderNotFoundError } from './catalog.js';

const FINAL_CODES = new Set([
	Code.InvalidArgument,
	Code.NotFound,
	Code.PermissionDenied,
	Code.Unauthenticated
]);

function isFinal(error: Error): boolean {
	return error instanceof FolderNotFoundError || (error instanceof ConnectError && FINAL_CODES.has(error.code));
}

export function createAppQueryClient(): QueryClient {
	return new QueryClient({
		defaultOptions: {
			queries: {
				staleTime: 30_000,
				// Long enough for Back to find the list, and with it the scroll position.
				gcTime: 30 * 60_000,
				retry: (failures, error) => failures < 2 && !isFinal(error),
				// Offline requests fail visibly instead of waiting without a message.
				networkMode: 'always',
				refetchOnReconnect: true
			}
		}
	});
}
