<script lang="ts">
	import { Code, ConnectError } from '@connectrpc/connect';
	import { createInfiniteQuery, createQuery } from '@tanstack/svelte-query';
	import { CaretLeft } from 'phosphor-svelte';
	import { page } from '$app/state';
	import { storageErrorMessage } from '#lib/storage-error.js';
	import { getAccount } from '../auth/session.svelte.js';
	import {
		entriesOptions,
		searchOptions,
		FolderNotFoundError,
		pathOptions,
		spaceIdOf,
		spacesOptions
	} from '../data/catalog.js';
	import { getChanges } from '../data/changes.svelte.js';
	import { viewHref, type View } from '../paths.js';
	import Button from '../ui/Button.svelte';
	import FileList from './FileList.svelte';
	import SearchField from './SearchField.svelte';
	import SortMenu from './SortMenu.svelte';
	import { SortChoice } from './sort.svelte.js';

	let { view }: { view: View } = $props();

	const account = getAccount();
	const changes = getChanges();
	const root = $derived(view === 'personal' ? 'Pliki prywatne' : 'Pliki wspólne');
	const folderId = $derived(page.url.searchParams.get('folder') ?? '');
	const text = $derived(page.url.searchParams.get('szukaj')?.trim() ?? '');

	const spaces = createQuery(() => spacesOptions(account));
	const spaceId = $derived(spaceIdOf(spaces.data, view));
	const path = createQuery(() => ({
		...pathOptions(account, spaceId ?? '', folderId),
		enabled: spaceId !== undefined
	}));
	const sort = $derived(new SortChoice(account.userId, spaceId ?? ''));
	const query = $derived({
		spaceId: spaceId ?? '',
		folderId,
		sortBy: sort.value.by,
		direction: sort.value.direction,
		fileType: sort.value.fileType
	});
	const listing = createInfiniteQuery(() => ({
		...entriesOptions(account, query),
		enabled: spaceId !== undefined && !text
	}));
	const search = createInfiniteQuery(() => ({
		...searchOptions(account, { ...query, text }),
		enabled: spaceId !== undefined && text !== ''
	}));
	/** What the list shows: the search while there is a text, the folder otherwise. */
	const entries = $derived(text ? search : listing);
	const loaded = $derived(text ? search.data?.map((hit) => hit.entry) : listing.data);
	const rows = $derived(loaded && changes.apply(loaded));
	const places = $derived(new Map(search.data?.map((hit) => [hit.entry.id, hit.path.at(-1)?.name ?? root])));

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

	/** Asks for the next page before its button is reached; runs again after every loaded page. */
	function loadAhead(count: number) {
		return (button: HTMLElement) => {
			void count;
			const observer = new IntersectionObserver(
				([{ isIntersecting }]) => {
					if (isIntersecting && !entries.isFetching) void entries.fetchNextPage();
				},
				{ rootMargin: '600px' }
			);
			observer.observe(button);
			return () => observer.disconnect();
		};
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

<div class="sticky top-0 z-20 -mx-[18px] hidden h-[72px] items-center gap-4 bg-canvas px-7 desk:flex">
	<SearchField />
</div>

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
			'flex items-center pt-3.5 pb-1.5 tracking-[-0.01em] desk:mx-0 desk:px-2.5 desk:pt-3 desk:pb-5',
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
		{#if spaceId !== undefined}<div class="ml-auto pl-2 desk:-my-2.5"><SortMenu {sort} /></div>{/if}
	</div>

	{#if blocked.length}
		{@render failure(blocked[0].error, retry, blocked.some((query) => query.isFetching))}
	{:else if spaces.data && spaceId === undefined}
		<p class="py-8 text-muted desk:px-2.5">To konto nie ma dostępu do tych plików.</p>
	{:else if !rows}
		<p role="status" class="py-8 text-muted desk:px-2.5">{text ? 'Szukam…' : 'Wczytuję pliki…'}</p>
	{:else}
		{#if rows.length}
			<FileList
				entries={rows}
				{sort}
				hrefFor={(entry) => viewHref(view, entry.id)}
				placeOf={text ? (entry) => places.get(entry.id) ?? '' : undefined}
			/>
		{:else if !entries.hasNextPage}
			<p class="py-8 text-muted desk:px-2.5">
				{#if text}
					Nie ma tu takiego pliku. Wpisz krótszy fragment nazwy.
				{:else if query.fileType !== 'ALL'}
					Nie ma tu plików tego rodzaju.
				{:else}
					{folderId ? 'Ten folder jest pusty.' : 'Nie ma tu jeszcze plików.'}
				{/if}
			</p>
		{/if}
		{#if entries.isError}
			{@render failure(entries.error, retryRest, entries.isFetching)}
		{:else if entries.hasNextPage}
			<div class="flex justify-center py-6" {@attach loadAhead(rows.length)}>
				<Button disabled={entries.isFetchingNextPage} onclick={() => entries.fetchNextPage()}>
					{entries.isFetchingNextPage ? 'Wczytuję' : 'Pokaż więcej'}
				</Button>
			</div>
		{/if}
	{/if}
{/if}
