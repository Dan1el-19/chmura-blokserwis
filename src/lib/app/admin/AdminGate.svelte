<script lang="ts">
	import { createQuery } from '@tanstack/svelte-query';
	import type { Snippet } from 'svelte';
	import { getAccount } from '../auth/session.svelte.js';
	import { limitsOptions } from '../data/settings.js';
	import { viewHref } from '../paths.js';
	import Failure from '../ui/Failure.svelte';
	import CardSkeleton from './CardSkeleton.svelte';

	/** Shows its content only to an administrator. It decides what is seen; the server guards the data itself. */
	let { children }: { children: Snippet } = $props();

	const account = getAccount();
	const limits = createQuery(() => limitsOptions(account));
</script>

{#if limits.data?.canManage}
	{@render children()}
{:else if limits.data}
	<div class="py-4 desk:px-2.5 desk:py-2">
		<p>Ta strona jest tylko dla administratora.</p>
		<a href={viewHref('shared')} class="inline-flex min-h-11 items-center font-medium underline">Przejdź do plików</a>
	</div>
{:else if limits.isError}
	<Failure error={limits.error} busy={limits.isFetching} retry={() => void limits.refetch()} />
{:else}
	<CardSkeleton />
{/if}
