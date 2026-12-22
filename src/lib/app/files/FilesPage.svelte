<script lang="ts">
	import { Code, ConnectError } from '@connectrpc/connect';
	import { createInfiniteQuery, createQuery } from '@tanstack/svelte-query';
	import { CaretLeft } from 'phosphor-svelte';
	import { page } from '$app/state';
	import { storageErrorMessage } from '#lib/storage-error.js';
	import { getAccount } from '../auth/session.svelte.js';
	import {
		entriesOptions,
		FolderNotFoundError,
		pathOptions,
		spaceIdOf,
		spacesOptions
	} from '../data/catalog.js';
	import { viewHref, type View } from '../paths.js';
	import Button from '../ui/Button.svelte';
	import FileList from './FileList.svelte';

	let { view }: { view: View } = $props();

	const account = getAccount();
	const root = $derived(view === 'personal' ? 'Pliki prywatne' : 'Pliki wspólne');
	const folderId = $derived(page.url.searchParams.get('folder') ?? '');

	const spaces = createQuery(() => spacesOptions(account));
	const spaceId = $derived(spaceIdOf(spaces.data, view));
	const path = createQuery(() => ({
		...pathOptions(account, spaceId ?? '', folderId),
		enabled: spaceId !== undefined
	}));
	const entries = createInfiniteQuery(() => ({
		...entriesOptions(account, { spaceId: spaceId ?? '', folderId, sortBy: 'MODIFIED_AT', direction: 'DESC' }),
		enabled: spaceId !== undefined
	}));

	const folder = $derived(path.data?.at(-1));
	const parents = $derived([
		{ name: root, href: viewHref(view) },
		...(path.data ?? []).slice(0, -1).map((entry) => ({ name: entry.name, href: viewHref(view, entry.id) }))
	]);
	const parent = $derived(parents[parents.length - 1]);

	const missing = $derived(
		path.error instanceof FolderNotFoundError ||
			(folderId !== '' && entries.error instanceof ConnectError && entries.error.code === Code.NotFound)
	);
	/** Without these answers there is nothing to show; a later failure keeps the loaded list. */
	const blocked = $derived(
		[spaces, path, entries].filter((query) => query.isError && query.data === undefined)
	);

	function retry() {
		for (const query of blocked) void query.refetch();
	}

	function retryRest() {
		void (entries.isFetchNextPageError ? entries.fetchNextPage() : entries.refetch());
	}
</script>

<svelte:head>
	<title>{folder?.name ?? root} | Chmura Blokserwis</title>
</svelte:head>

{#snippet failure(error: unknown, again: () => void, busy: boolean)}
	<div role="alert" class="flex flex-col items-start gap-3 py-8 desk:px-2.5">
		<p class="wrap-anywhere text-danger">{storageErrorMessage(error)}</p>
		<Button disabled={busy} onclick={again}>Spróbuj ponownie</Button>
	</div>
{/snippet}

{#if missing}
	<div class="py-9 desk:px-2.5">
		<h1 class="text-[23px] leading-[1.2] font-semibold tracking-[-0.01em]">Nie znaleziono tego folderu.</h1>
		<p class="mt-2.5 text-muted">
			Mógł zostać usunięty albo przeniesiony. Przejdź do:
			<a href={viewHref(view)} class="inline-flex min-h-11 items-center font-medium text-ink underline">{root}</a>
		</p>
	</div>
{:else}
	<div
		class={[
			'flex items-center pt-3.5 pb-1.5 tracking-[-0.01em] desk:mx-0 desk:px-2.5 desk:pt-2 desk:pb-5',
			folderId && '-mr-2.5 -ml-3.5'
		]}
	>
		{#if folderId}
			<a
				href={parent.href}
				aria-label="Wróć do: {parent.name}"
				class="grid size-11 shrink-0 place-items-center rounded-[14px] text-muted hover:bg-fill desk:hidden"
			>
				<CaretLeft size={18} weight="bold" aria-hidden="true" />
			</a>
		{/if}
		<div
			class="flex min-h-[46px] min-w-0 flex-col justify-center leading-[1.2] desk:min-h-0 desk:flex-row desk:flex-wrap desk:justify-start desk:gap-x-2.5 desk:text-[25px]"
		>
			{#if folderId}
				<div class="truncate text-[13.5px] leading-[18px] tracking-normal text-muted desk:hidden">{parent.name}</div>
				<nav aria-label="Ścieżka" class="hidden max-w-full flex-wrap gap-x-2.5 text-muted desk:flex">
					{#each parents as item (item.href)}
						<a href={item.href} class="max-w-full truncate hover:text-ink">{item.name}</a>
						<span aria-hidden="true">/</span>
					{/each}
				</nav>
			{/if}
			<h1 class="min-h-[1.2em] text-[23px] font-semibold wrap-anywhere desk:text-[25px]">
				{folderId ? folder?.name : root}
			</h1>
		</div>
	</div>

	{#if blocked.length}
		{@render failure(blocked[0].error, retry, blocked.some((query) => query.isFetching))}
	{:else if spaces.data && spaceId === undefined}
		<p class="py-8 text-muted desk:px-2.5">To konto nie ma dostępu do tych plików.</p>
	{:else if !entries.data}
		<p role="status" class="py-8 text-muted desk:px-2.5">Wczytuję pliki…</p>
	{:else}
		{#if entries.data.length}
			<FileList entries={entries.data} hrefFor={(entry) => viewHref(view, entry.id)} />
		{:else if !entries.hasNextPage}
			<p class="py-8 text-muted desk:px-2.5">
				{folderId ? 'Ten folder jest pusty.' : 'Nie ma tu jeszcze plików.'}
			</p>
		{/if}
		{#if entries.isError}
			{@render failure(entries.error, retryRest, entries.isFetching)}
		{:else if entries.hasNextPage}
			<div class="flex justify-center py-6">
				<Button disabled={entries.isFetchingNextPage} onclick={() => entries.fetchNextPage()}>
					{entries.isFetchingNextPage ? 'Wczytuję' : 'Pokaż więcej'}
				</Button>
			</div>
		{/if}
	{/if}
{/if}
