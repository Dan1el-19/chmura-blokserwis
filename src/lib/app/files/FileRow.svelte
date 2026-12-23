<script lang="ts">
	import { Link } from 'phosphor-svelte';
	import { EntryKind, type Entry } from '#lib/gen/unisourcecfl/catalog/v1/catalog_pb.js';
	import type { ComponentProps } from 'svelte';
	import type { HTMLAttributes } from 'svelte/elements';
	import type { ShareLink } from '#lib/gen/unisourcecfl/catalog/v1/catalog_pb.js';
	import { downloadsText, stateText } from '../data/shares.js';
	import { formatDay, formatSize, splitName } from './format.js';
	import { longPress } from './long-press.js';
	import RowMenu from '../ui/RowMenu.svelte';
	import { rowFade } from '../ui/slide-rows.js';
	import EntryCheckbox from './EntryCheckbox.svelte';

	type Props = {
		entry: Entry;
		href?: string;
		now: Date;
		/** Shows when the entry was added instead of when it changed. */
		added?: boolean;
		/** The folder that holds a search result. */
		place?: string;
		link?: ShareLink;
		selected: boolean;
		/** Tapping anywhere selects, because something is already selected on a phone. */
		selecting: boolean;
		onselect: (range: boolean) => void;
		onopen: () => void;
		onshare: () => void;
		actions: ComponentProps<typeof RowMenu>['items'];
		/** Dragging and dropping. */
		row?: HTMLAttributes<HTMLElement>;
	};
	let { entry, href, now, added = false, place, link, selected, selecting, onselect, onopen, onshare, actions, row }: Props = $props();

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
	transition:rowFade
	class={[
		'group relative h-[60px] desk:h-11 [&>td]:border-b [&>td]:border-line',
		selected
			? '[&>td]:bg-selection [&>td:first-child]:rounded-l-xl [&>td:last-child]:rounded-r-xl'
			: 'hover:bg-hover',
		'data-over:[&>td]:bg-selection'
	]}
	{@attach longPress(() => selected || onselect(false))}
>
	<td>
		<EntryCheckbox {entry} {selected} {onselect} />
	</td>
	<td class="pl-1.5 desk:pr-2.5 desk:pl-0">
		<div class="flex items-center">
			<div class={['min-w-0 grow desk:pr-0', !link && 'pr-2.5']}>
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
			</div>
			{#if link}
				<button
					type="button"
					aria-label="Link do: {entry.name}"
					onclick={onshare}
					class="relative z-10 grid h-[59px] w-11 shrink-0 cursor-pointer place-items-center rounded-[14px] text-faint hover:bg-fill desk:hidden"
				>
					<Link size={15} weight="bold" aria-hidden="true" />
				</button>
			{/if}
		</div>
	</td>
	<td class="hidden px-2.5 text-muted desk:table-cell">
		{#if link}
			<button
				type="button"
				aria-label="Link do: {entry.name}, {stateText(link, now) || downloadsText(link)}"
				onclick={onshare}
				class="relative z-10 -ml-2.5 flex h-8 max-w-full cursor-pointer items-center gap-2 rounded-[9px] px-2.5 hover:bg-fill hover:text-ink"
			>
				<Link size={14} weight="bold" class="shrink-0 text-faint" aria-hidden="true" />
				<span class="truncate">{stateText(link, now) || downloadsText(link)}</span>
			</button>
		{/if}
	</td>
	<td class="hidden px-2.5 text-muted desk:table-cell">{size}</td>
	<td class="hidden px-2.5 text-right text-muted desk:table-cell">{changed}</td>
	<td>
		<!-- On the phone a tap in a row then only selects. -->
		<RowMenu name={entry.name} items={actions} class={['h-[59px] w-11 rounded-[14px] desk:ml-auto desk:h-8 desk:w-9 desk:rounded-[9px]', selecting && 'invisible']} />
	</td>
</tr>

<style>
	tr {
		-webkit-touch-callout: none;
	}
</style>
