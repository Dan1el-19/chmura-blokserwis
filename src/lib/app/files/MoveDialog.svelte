<script lang="ts">
	import { createInfiniteQuery, createQuery } from '@tanstack/svelte-query';
	import { CaretLeft, CaretRight } from 'phosphor-svelte';
	import { EntryKind, type Entry } from '#lib/gen/unisourcecfl/catalog/v1/catalog_pb.js';
	import { storageErrorMessage } from '#lib/storage-error.js';
	import { getAccount } from '../auth/session.svelte.js';
	import { entriesOptions, spaceIdOf, spacesOptions } from '../data/catalog.js';
	import { getChanges, type Target } from '../data/changes.svelte.js';
	import { VIEWS, type View } from '../paths.js';
	import Button from '../ui/Button.svelte';
	import Dialog from '../ui/Dialog.svelte';
	import FileIcon from '../ui/FileIcon.svelte';
	import { loadAhead } from '../ui/load-ahead.js';
	import { alreadyIn } from './drag.svelte.js';

	type Props = {
		entries: Entry[];
		view: View;
		/** Folders down to the one the window opens in. */
		path: Entry[];
		onmove: (target: Target) => void;
		onclose: () => void;
	};
	let { entries, view, path, onmove, onclose }: Props = $props();

	const account = getAccount();
	const changes = getChanges();
	// Where the person has gone inside the window; it opens anew for every move.
	// svelte-ignore state_referenced_locally
	let place = $state.raw({ view, path });

	const spaces = createQuery(() => spacesOptions(account));
	const available = $derived(VIEWS.filter((item) => spaceIdOf(spaces.data, item.view) !== undefined));
	const root = $derived(VIEWS.find((item) => item.view === place.view)!.label);
	const spaceId = $derived(spaceIdOf(spaces.data, place.view) ?? '');
	const folder = $derived(place.path.at(-1));
	const target = $derived({ spaceId, folderId: folder?.id ?? '', label: folder?.name ?? root });

	const listing = createInfiniteQuery(() => ({
		...entriesOptions(account, { spaceId, folderId: target.folderId, sortBy: 'NAME', direction: 'ASC' }),
		enabled: spaceId !== ''
	}));
	const moved = $derived(new Set(entries.map((entry) => entry.id)));
	const folders = $derived(
		listing.data &&
			changes.apply(listing.data).filter((entry) => entry.kind === EntryKind.FOLDER && !moved.has(entry.id))
	);
	/** Folders come first, so nothing follows the first file. */
	const more = $derived(listing.hasNextPage && listing.data?.at(-1)?.kind === EntryKind.FOLDER);
</script>

<Dialog bind:open={() => true, (open) => open || onclose()} title="Przenieś">
	<div class="flex min-h-0 flex-col gap-3">
		{#if available.length > 1}
			<div role="radiogroup" aria-label="Miejsce" class="flex rounded-[14px] bg-fill p-1">
				{#each available as item (item.view)}
					<label
						class="grid min-h-10 grow cursor-pointer place-items-center rounded-[10px] px-2 text-center font-medium text-muted has-checked:bg-canvas has-checked:text-ink has-checked:shadow-sm has-focus-visible:outline-2 has-focus-visible:outline-focus"
					>
						<input
							type="radio"
							name="miejsce"
							class="sr-only"
							checked={item.view === place.view}
							onchange={() => (place = { view: item.view, path: [] })}
						/>
						{item.label}
					</label>
				{/each}
			</div>
		{/if}
		<div class="flex min-h-11 items-center gap-1 font-semibold">
			{#if folder}
				<button
					type="button"
					aria-label="Wróć do: {place.path.at(-2)?.name ?? root}"
					onclick={() => (place = { ...place, path: place.path.slice(0, -1) })}
					class="-ml-2 grid size-11 shrink-0 cursor-pointer place-items-center rounded-[14px] text-muted hover:bg-fill"
				>
					<CaretLeft size={18} weight="bold" aria-hidden="true" />
				</button>
			{/if}
			<h3 class="truncate" title={target.label}>{target.label}</h3>
		</div>
		<div class="-mx-2 h-[min(312px,45dvh)] overflow-y-auto px-2">
			{#if folders?.length}
				<ul aria-label="Foldery">
					{#each folders as item (item.id)}
						<li class="border-b border-line">
							<button
								type="button"
								onclick={() => (place = { ...place, path: [...place.path, item] })}
								class="flex min-h-[52px] w-full cursor-pointer items-center gap-3 rounded-lg px-1 text-left hover:bg-hover"
							>
								<FileIcon name={item.name} folder />
								<span class="min-w-0 grow truncate">{item.name}</span>
								<CaretRight size={14} weight="bold" class="shrink-0 text-muted" aria-hidden="true" />
							</button>
						</li>
					{/each}
				</ul>
			{/if}
			{#if listing.isError}
				<div role="alert" class="flex flex-col items-start gap-3 py-3">
					<p class="text-danger">{storageErrorMessage(listing.error)}</p>
					<Button
						disabled={listing.isFetching}
						onclick={() => (listing.isFetchNextPageError ? listing.fetchNextPage() : listing.refetch())}
					>
						Spróbuj ponownie
					</Button>
				</div>
			{:else if !folders}
				<p role="status" class="py-3 text-muted">Wczytuję foldery…</p>
			{:else if more}
				<p
					role="status"
					class="py-3 text-muted"
					{@attach loadAhead(listing.data?.length ?? 0, () => {
						if (!listing.isFetching) void listing.fetchNextPage();
					})}
				>
					Wczytuję foldery…
				</p>
			{:else if !folders.length}
				<p class="py-3 text-muted">Nie ma tu folderów.</p>
			{/if}
		</div>
	</div>
	{#snippet footer()}
		<Button onclick={onclose}>Anuluj</Button>
		<Button
			variant="accent"
			disabled={!spaceId || alreadyIn(entries, target)}
			onclick={() => {
				onmove(target);
				onclose();
			}}
		>
			Przenieś tutaj
		</Button>
	{/snippet}
</Dialog>
