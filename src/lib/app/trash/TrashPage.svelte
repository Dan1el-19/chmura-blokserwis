<script lang="ts">
	import { createInfiniteQuery, createQuery } from '@tanstack/svelte-query';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import type { Entry } from '#lib/gen/unisourcecfl/catalog/v1/catalog_pb.js';
	import { getAccount } from '../auth/session.svelte.js';
	import { spaceIdOf, spacesOptions } from '../data/catalog.js';
	import { getChanges, type ClashChoice, type NameClash } from '../data/changes.svelte.js';
	import { trashOptions } from '../data/trash.js';
	import { Selection } from '../files/selection.svelte.js';
	import { trashHref, trashView, VIEWS } from '../paths.js';
	import PageHeading from '../shell/PageHeading.svelte';
	import { getScreens } from '../shell/screens.js';
	import Failure from '../ui/Failure.svelte';
	import Leaving from '../ui/Leaving.svelte';
	import ListEnd from '../ui/ListEnd.svelte';
	import RowsSkeleton from '../ui/RowsSkeleton.svelte';
	import Segments from '../ui/Segments.svelte';
	import DeleteDialog from './DeleteDialog.svelte';
	import RestoreConflictDialog from './RestoreConflictDialog.svelte';
	import TrashBar from './TrashBar.svelte';
	import TrashList from './TrashList.svelte';

	const account = getAccount();
	const changes = getChanges();
	const screens = getScreens();
	const view = $derived(trashView(page.url));
	const root = $derived(VIEWS.find((item) => item.view === view)!.label);

	const place = $derived({ path: [`trash-${view}`] });

	const spaces = createQuery(() => spacesOptions(account));
	const spaceId = $derived(spaceIdOf(spaces.data, view));
	const list = createInfiniteQuery(() => ({
		...trashOptions(account, spaceId ?? ''),
		enabled: spaceId !== undefined
	}));
	const items = $derived.by(() => {
		if (!list.data) return undefined;
		const shown = new Set(changes.apply(list.data.map(({ entry }) => entry)).map((entry) => entry.id));
		return list.data.filter(({ entry }) => shown.has(entry.id));
	});
	const blocked = $derived([spaces, list].filter((query) => query.isError && query.data === undefined));

	const selection = $derived.by(() => {
		void view;
		return new Selection(() => items?.map(({ entry }) => entry) ?? []);
	});

	let deleting = $state.raw<Entry[]>();
	/** Taken names are asked about one after another. */
	let clashes = $state.raw<NameClash[]>([]);

	async function restore(entries: Entry[]) {
		const found = await changes.restore(entries);
		clashes = [...clashes, ...found];
	}

	function settle(clash: NameClash, choice: ClashChoice) {
		clashes = clashes.slice(1);
		void changes.settle(clash, choice);
	}
</script>

<PageHeading name="Kosz" />

<div class="pt-4 desk:flex desk:items-center desk:justify-between desk:px-2.5 desk:pt-0 desk:pb-1">
	<Segments
		label="Miejsce"
		options={VIEWS.map((item) => ({ value: item.view, label: item.label }))}
		value={view}
		onchange={(next) => void goto(trashHref(next), { replace: true, reset: false })}
	/>
	{#if items?.length}<span class="hidden text-sm text-muted desk:inline">Pliki znikają po 30 dniach</span>{/if}
</div>

{#if blocked.length}
	<Failure
		error={blocked[0].error}
		busy={blocked.some((query) => query.isFetching)}
		retry={() => blocked.forEach((query) => void query.refetch())}
	/>
{:else if spaces.data && spaceId === undefined}
	<p class="py-8 text-muted desk:px-2.5">To konto nie ma dostępu do tych plików.</p>
{:else if !items}
	<div {@attach screens.wait(place)}><RowsSkeleton kind="trash" label="Wczytuję kosz…" /></div>
{:else}
	<div {@attach screens.show(place)}>
		{#if items.length}
			{#key view}<TrashList {items} {root} {selection} onrestore={(entry) => void restore([entry])} />{/key}
		{:else if !list.hasNextPage}
			<p class="py-7 text-muted desk:px-2.5">Kosz jest pusty.</p>
		{/if}
		<ListEnd query={list} count={items.length} />
	</div>
{/if}

<TrashBar
	{selection}
	ondelete={() => (deleting = selection.entries)}
	onrestore={() => void restore(selection.entries)}
/>

<Leaving value={deleting}>
	{#snippet children(entries)}
		<DeleteDialog {entries} run={() => changes.deleteForever(entries)} onclose={() => (deleting = undefined)} />
	{/snippet}
</Leaving>
<Leaving value={deleting ? undefined : clashes[0]}>
	{#snippet children(clash)}
		{#key clash}
			<RestoreConflictDialog
				{clash}
				choose={(choice) => settle(clash, choice)}
				onclose={() => (clashes = clashes.slice(1))}
			/>
		{/key}
	{/snippet}
</Leaving>
