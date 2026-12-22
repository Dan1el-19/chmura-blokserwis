<script lang="ts">
	import { Check } from 'phosphor-svelte';
	import { EntryKind, type Entry } from '#lib/gen/unisourcecfl/catalog/v1/catalog_pb.js';
	import type { HTMLAttributes } from 'svelte/elements';
	import FileIcon from '../ui/FileIcon.svelte';
	import { formatDay, formatSize, splitName } from './format.js';
	import { longPress } from './long-press.js';

	type Props = {
		entry: Entry;
		href?: string;
		now: Date;
		/** Shows when the entry was added instead of when it changed. */
		added?: boolean;
		/** The folder that holds a search result. */
		place?: string;
		selected: boolean;
		/** Tapping anywhere selects, because something is already selected on a phone. */
		selecting: boolean;
		onselect: (range: boolean) => void;
		onopen: () => void;
		/** Dragging and dropping. */
		row?: HTMLAttributes<HTMLElement>;
	};
	let { entry, href, now, added = false, place, selected, selecting, onselect, onopen, row }: Props = $props();

	const folder = $derived(entry.kind === EntryKind.FOLDER);
	const name = $derived(folder ? { stem: entry.name, ext: '' } : splitName(entry.name));
	const size = $derived(formatSize(entry.sizeBytes));
	const changed = $derived(added ? formatDay(entry.createdAt, now) : folder ? '' : formatDay(entry.modifiedAt, now));

	function onclick(event: MouseEvent) {
		// Ctrl on a folder keeps its usual meaning: a new tab.
		if (selecting || event.shiftKey || (!folder && (event.ctrlKey || event.metaKey))) {
			event.preventDefault();
			onselect(event.shiftKey);
		} else if (!folder) onopen();
	}
</script>

{#snippet label()}
	<span class="truncate">{name.stem}</span>{#if name.ext}<span class="shrink-0">{name.ext}</span>{/if}
{/snippet}

<tr
	{...row}
	class={[
		'group relative h-[60px] desk:h-11 [&>td]:border-b [&>td]:border-line',
		selected
			? '[&>td]:bg-selection [&>td:first-child]:rounded-l-xl [&>td:nth-child(2)]:rounded-r-xl desk:[&>td:nth-child(2)]:rounded-r-none desk:[&>td:last-child]:rounded-r-xl'
			: 'hover:bg-hover',
		'data-over:[&>td]:bg-selection'
	]}
	{@attach longPress(() => selected || onselect(false))}
>
	<td>
		<label class="relative z-10 grid h-[60px] cursor-pointer place-items-center select-none desk:h-11 desk:w-[45px]">
			<input
				type="checkbox"
				checked={selected}
				aria-label="Zaznacz: {entry.name}"
				onclick={(event) => onselect(event.shiftKey)}
				class="peer absolute size-6 cursor-pointer appearance-none rounded-[7px] border-[1.5px] border-muted opacity-0 checked:border-accent checked:bg-accent checked:opacity-100 focus-visible:opacity-100 desk:size-[18px] desk:rounded-[5px] desk:group-hover:opacity-100"
			/>
			<Check
				weight="bold"
				class="pointer-events-none invisible absolute size-[15px] text-on-accent peer-checked:visible desk:size-3"
				aria-hidden="true"
			/>
			<span class="peer-checked:invisible peer-focus-visible:invisible desk:group-hover:invisible">
				<span class="desk:hidden"><FileIcon name={entry.name} {folder} size={28} /></span>
				<span class="hidden desk:block"><FileIcon name={entry.name} {folder} /></span>
			</span>
		</label>
	</td>
	<td class="pr-2.5 pl-1.5 desk:pl-0">
		<div class="flex text-base font-medium desk:text-[0.9375rem]" title={entry.name}>
			<!-- The link or button covers the whole row. -->
			{#if href}
				<a {href} {onclick} draggable="false" class="flex min-w-0 after:absolute after:inset-0">{@render label()}</a>
			{:else}
				<button type="button" {onclick} class="flex min-w-0 cursor-pointer text-left after:absolute after:inset-0">
					{@render label()}
				</button>
			{/if}
			{#if place}
				<span class="ml-3 hidden max-w-[45%] shrink-0 truncate font-normal text-muted desk:inline">{place}</span>
			{/if}
		</div>
		<div class="truncate text-[0.8125rem] text-muted desk:hidden">{[place, size, changed].filter(Boolean).join(', ')}</div>
	</td>
	<td class="hidden px-2.5 text-muted desk:table-cell">{size}</td>
	<td class="hidden px-2.5 text-right text-muted desk:table-cell">{changed}</td>
</tr>

<style>
	tr {
		-webkit-touch-callout: none;
	}
</style>
