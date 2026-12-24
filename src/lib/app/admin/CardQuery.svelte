<script lang="ts" generics="T">
	import { Code, ConnectError } from '@connectrpc/connect';
	import { useQueryClient, type CreateQueryResult } from '@tanstack/svelte-query';
	import type { Snippet } from 'svelte';
	import { needsOrganization } from '#lib/admin-request.js';
	import { getAccount } from '../auth/session.svelte.js';
	import { keys } from '../data/keys.js';
	import OrganizationChoice from '../quotes/OrganizationChoice.svelte';
	import Failure from '../ui/Failure.svelte';
	import CardSkeleton from './CardSkeleton.svelte';

	/** Data of a card: a skeleton while it loads, then the content, or why there is none. Loaded data stays when a refresh fails. */
	let { query, children }: { query: CreateQueryResult<T>; children: Snippet<[T]> } = $props();

	const client = useQueryClient();
	const account = getAccount();
	const denied = $derived(query.error instanceof ConnectError && query.error.code === Code.PermissionDenied);
</script>

{#if needsOrganization(query.error)}
	<OrganizationChoice
		retry={() => client.invalidateQueries({ queryKey: keys.admin(account) })}
		reason="Te dane widzi tylko administrator organizacji. Wybierz swoją."
		none="To konto nie należy do organizacji, której dotyczą te dane."
	/>
{:else if denied}
	<p role="alert" class="py-4 desk:px-2.5">Serwer nie rozpoznaje tego konta jako administratora, więc nie pokazuje tych danych.</p>
{:else if query.data !== undefined}
	{@render children(query.data)}
{:else if query.isError}
	<Failure error={query.error} busy={query.isFetching} retry={() => void query.refetch()} />
{:else}
	<CardSkeleton />
{/if}
