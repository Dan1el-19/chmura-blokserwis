<script lang="ts">
	import { CaretDown, CaretUp } from 'phosphor-svelte';
	import type { HTMLAttributes } from 'svelte/elements';
	import { EntryKind, type Entry, type ShareLink } from '#lib/gen/unisourcecfl/catalog/v1/catalog_pb.js';
	import type { SortBy } from '../data/catalog.js';
	import FileRow from './FileRow.svelte';
	import type { ComponentProps } from 'svelte';
	import { desk } from '../ui/desk.js';
	import { slideRows } from '../ui/slide-rows.js';
	import { groupEntries } from './groups.js';
	import type { Selection } from './selection.svelte.js';
	import type { SortChoice } from './sort.svelte.js';

	type Props = {
		entries: Entry[];
		sort: SortChoice;
		selection: Selection;
		hrefFor: (folder: Entry) => string;
		/** Where a search result lies; absent in a plain list. */
		placeOf?: (entry: Entry) => string;
		linkOf: (entry: Entry) => ShareLink | undefined;
		onopen: (file: Entry) => void;
		onshare: (entry: Entry) => void;
		/** The menu of a row. */
		actionsOf: (entry: Entry) => ComponentProps<typeof FileRow>['actions'];
		/** Attributes that let a row be dragged and dropped on. */
		dragOf: (entry: Entry) => HTMLAttributes<HTMLElement>;
	};
	let { entries, sort, selection, hrefFor, placeOf, linkOf, onopen, onshare, actionsOf, dragOf }: Props = $props();

	const { by, direction } = $derived(sort.value);
	const added = $derived(by === 'CREATED_AT');
	// Counted again with every new list, so a page left open overnight moves on to the next day.
	const now = $derived((void entries, new Date()));
	const groups = $derived(groupEntries(entries, by, now));
</script>

{#snippet column(id: SortBy, label: string, end = false)}
	{const active = $derived(by === id)}
	<th scope="col" aria-sort={active ? (direction === 'ASC' ? 'ascending' : 'descending') : undefined}>
		<button
			type="button"
			onclick={() => sort.choose(id)}
			class={['flex h-8 cursor-pointer items-center gap-1.5 font-medium hover:text-ink', end && 'ml-auto']}
		>
			{label}
			{#if active}
				{#if direction === 'ASC'}
					<CaretUp size={11} weight="bold" aria-hidden="true" />
				{:else}
					<CaretDown size={11} weight="bold" aria-hidden="true" />
				{/if}
			{/if}
		</button>
	</th>
{/snippet}

<table
	class="-mx-2.5 w-[calc(100%+20px)] table-fixed border-separate border-spacing-0 tabular-nums desk:mx-0 desk:w-full"
	{@attach slideRows}
>
	<colgroup>
		<col class="w-[46px] desk:w-14" />
		<col />
		<!-- Hidden cells take no column, so on the phone the third one holds the menu. -->
		<col class="w-11 desk:w-[20%]" />
		<col class="w-0 desk:w-[13%]" />
		<col class="w-0 desk:w-[13%]" />
		<col class="w-0 desk:w-11" />
	</colgroup>
	<thead class="hidden text-sm text-muted desk:table-header-group">
		<tr class="[&>*]:h-8 [&>*]:border-b [&>*]:border-line [&>*:nth-child(n+3)]:px-2.5">
			<td></td>
			{@render column('NAME', 'Nazwa')}
			<th scope="col" class="text-left font-medium">Link</th>
			{@render column('SIZE', 'Rozmiar')}
			{#if added}
				{@render column('CREATED_AT', 'Dodano', true)}
			{:else}
				{@render column('MODIFIED_AT', 'Zmieniono', true)}
			{/if}
			<td></td>
		</tr>
	</thead>
	{#each groups as group (group.title)}
		<tbody class="group/files">
			<tr>
				<th
					colspan="6"
					scope="rowgroup"
					class="h-[50px] px-2.5 pb-1 text-left align-bottom group-first-of-type/files:h-11 group-first-of-type/files:pb-0 group-first-of-type/files:align-middle desk:h-[50px]! desk:border-b desk:border-line desk:pb-[9px]! desk:align-bottom!"
				>
					<h2 class="text-sm font-semibold">{group.title}</h2>
				</th>
			</tr>
			{#each group.entries as entry (entry.id)}
				<FileRow
					{entry}
					row={dragOf(entry)}
					{now}
					{added}
					place={placeOf?.(entry)}
					href={entry.kind === EntryKind.FOLDER ? hrefFor(entry) : undefined}
					selected={selection.has(entry.id)}
					selecting={!desk.current && selection.count > 0}
					onselect={(range) => selection.toggle(entry.id, range)}
					link={linkOf(entry)}
					onopen={() => onopen(entry)}
					onshare={() => onshare(entry)}
					actions={actionsOf(entry)}
				/>
			{/each}
		</tbody>
	{/each}
</table>
