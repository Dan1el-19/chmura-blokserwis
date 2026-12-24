<script lang="ts" generics="T">
	import { Code, ConnectError } from '@connectrpc/connect';
	import type { CreateQueryResult } from '@tanstack/svelte-query';
	import type { Snippet } from 'svelte';
	import Failure from '../ui/Failure.svelte';
	import CardSkeleton from './CardSkeleton.svelte';

	/** Data of a card: a skeleton while it loads, then the content, or why there is none. Loaded data stays when a refresh fails. */
	let { query, children }: { query: CreateQueryResult<T>; children: Snippet<[T]> } = $props();

	const denied = $derived(query.error instanceof ConnectError && query.error.code === Code.PermissionDenied);
</script>

{#if denied}
	<p role="alert" class="py-4 desk:px-2.5">Serwer nie rozpoznaje tego konta jako administratora, więc nie pokazuje tych danych.</p>
{:else if query.data !== undefined}
	{@render children(query.data)}
{:else if query.isError}
	<Failure error={query.error} busy={query.isFetching} retry={() => void query.refetch()} />
{:else}
	<CardSkeleton />
{/if}
