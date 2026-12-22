<script lang="ts">
	import { EntryKind, type Entry } from '#lib/gen/unisourcecfl/catalog/v1/catalog_pb.js';
	import FileIcon from '../ui/FileIcon.svelte';
	import { formatDay, formatSize, splitName } from './format.js';

	let { entry, href, now }: { entry: Entry; href?: string; now: Date } = $props();

	const folder = $derived(entry.kind === EntryKind.FOLDER);
	const name = $derived(folder ? { stem: entry.name, ext: '' } : splitName(entry.name));
	const size = $derived(formatSize(entry.sizeBytes));
	const changed = $derived(folder ? '' : formatDay(entry.modifiedAt, now));
</script>

{#snippet label()}
	<span class="truncate">{name.stem}</span>{#if name.ext}<span class="shrink-0">{name.ext}</span>{/if}
{/snippet}

<tr class={['relative h-[60px] desk:h-11 [&>td]:border-b [&>td]:border-line', href && 'hover:bg-hover']}>
	<td class="pl-[9px] desk:pl-2.5">
		<span class="desk:hidden"><FileIcon name={entry.name} {folder} size={28} /></span>
		<span class="hidden desk:block"><FileIcon name={entry.name} {folder} /></span>
	</td>
	<td class="pr-2.5 pl-1.5 desk:pl-0">
		<div class="flex text-base font-medium desk:text-[15px]" title={entry.name}>
			{#if href}
				<!-- The link covers the whole row. -->
				<a {href} class="flex min-w-0 after:absolute after:inset-0">{@render label()}</a>
			{:else}
				{@render label()}
			{/if}
		</div>
		<div class="text-[13px] text-muted desk:hidden">{[size, changed].filter(Boolean).join(', ')}</div>
	</td>
	<td class="hidden px-2.5 text-muted desk:table-cell">{size}</td>
	<td class="hidden px-2.5 text-right text-muted desk:table-cell">{changed}</td>
</tr>
