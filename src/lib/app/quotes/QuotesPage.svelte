<script lang="ts">
	import { Code, ConnectError } from '@connectrpc/connect';
	import { createInfiniteQuery } from '@tanstack/svelte-query';
	import { Plus } from 'phosphor-svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { getAccount } from '../auth/session.svelte.js';
	import { quotesOptions } from '../data/quotes.js';
	import { quoteHref, QUOTES } from '../paths.js';
	import PageHeading from '../shell/PageHeading.svelte';
	import { desk } from '../ui/desk.js';
	import Failure from '../ui/Failure.svelte';
	import ListEnd from '../ui/ListEnd.svelte';
	import RowsSkeleton from '../ui/RowsSkeleton.svelte';
	import Segments from '../ui/Segments.svelte';
	import OrganizationChoice from './OrganizationChoice.svelte';
	import QuoteRow from './QuoteRow.svelte';

	const SCOPES = [
		{ value: 'active', label: 'Aktywne' },
		{ value: 'archive', label: 'Archiwum' }
	];

	const account = getAccount();
	const archived = $derived(page.url.searchParams.get('archiwum') === '1');
	const list = createInfiniteQuery(() => quotesOptions(account, archived));
	const denied = $derived(list.error instanceof ConnectError && list.error.code === Code.PermissionDenied);
	const now = $derived((void list.data, new Date()));
</script>

{#snippet add()}
	<a
		href={quoteHref('nowa')}
		aria-label="Nowa wycena"
		class="flex h-[60px] w-[60px] items-center justify-center rounded-[22px] bg-solid font-semibold text-on-solid shadow-pop hover:opacity-90 desk:h-10 desk:w-auto desk:gap-[9px] desk:rounded-xl desk:pr-[18px] desk:pl-[15px] desk:shadow-none"
	>
		<Plus size={desk.current ? 15 : 23} weight="bold" aria-hidden="true" />
		<span class="hidden desk:inline">Nowa wycena</span>
	</a>
{/snippet}

<PageHeading name="Wyceny">
	{#if desk.current && !denied}{@render add()}{/if}
</PageHeading>

{#if denied}
	<OrganizationChoice retry={() => list.refetch()} />
{:else}
	<div class="pt-4 pb-2 desk:px-2.5 desk:pt-0 desk:pb-3.5">
		<Segments
			label="Zakres"
			options={SCOPES}
			value={archived ? 'archive' : 'active'}
			onchange={(scope) => void goto(scope === 'archive' ? `${QUOTES}?archiwum=1` : QUOTES, { reset: false })}
		/>
	</div>
	{#if list.isError && !list.data}
		<Failure error={list.error} busy={list.isFetching} retry={() => void list.refetch()} />
	{:else if !list.data}
		<RowsSkeleton kind="quotes" label="Wczytuję wyceny…" />
	{:else if list.data.length}
		<div class="hidden h-10 items-center gap-4 border-b border-line px-2.5 text-sm font-medium text-muted desk:flex" aria-hidden="true">
			<span class="grow pl-[39px]">Nazwa</span>
			<span class="w-[24%] shrink-0">Klient</span>
			<span class="w-[118px] shrink-0">Numer</span>
			<span class="w-[94px] shrink-0">Data</span>
			<span class="w-[148px] shrink-0 text-right">Wartość brutto</span>
		</div>
		<ul aria-label="Wyceny" class="-mx-2.5 tabular-nums desk:mx-0">
			{#each list.data as quote (quote.id)}<QuoteRow {quote} {now} />{/each}
		</ul>
		<ListEnd query={list} count={list.data.length} />
	{:else}
		<p class="py-7 text-muted desk:px-2.5">Nie ma tu wycen.</p>
	{/if}
	{#if !desk.current}
		<div class="fixed right-5 bottom-[calc(26px+env(safe-area-inset-bottom))] z-20">{@render add()}</div>
	{/if}
{/if}
