<script lang="ts">
	import type { Entry } from '#lib/gen/unisourcecfl/catalog/v1/catalog_pb.js';
	import { daysLeft, type Trashed } from '../data/trash.js';
	import EntryCheckbox from '../files/EntryCheckbox.svelte';
	import { slideRows } from '../ui/slide-rows.js';
	import type { Selection } from '../files/selection.svelte.js';
	import { fade } from '../ui/motion.js';
	import { counted } from '../ui/plural.js';

	type Props = {
		items: Trashed[];
		/** What the top of this space is called. */
		root: string;
		selection: Selection;
		onrestore: (entry: Entry) => void;
	};
	let { items, root, selection, onrestore }: Props = $props();

	const now = $derived((void items, new Date()));
</script>

<div class="flex justify-between pt-[18px] pb-2 text-sm text-muted desk:border-b desk:border-line desk:px-2.5 desk:pt-3 desk:pb-2.5">
	<span class="desk:hidden">Pliki znikają po 30 dniach</span>
	<span class="hidden pl-[46px] font-medium desk:inline">Nazwa</span>
	<span class="desk:font-medium">Zostało</span>
</div>
<ul aria-label="Pliki w koszu" class="-mx-2.5 tabular-nums desk:mx-0" {@attach slideRows}>
	{#each items as { entry, folder, purgeAt } (entry.id)}
		{const selected = $derived(selection.has(entry.id))}
		{const days = $derived(daysLeft(purgeAt, now))}
		<li
			transition:fade
			class={[
				'group relative flex min-h-[62px] items-center pr-2.5 desk:min-h-12',
				selected ? 'rounded-xl bg-selection' : 'border-b border-line hover:bg-hover'
			]}
		>
			<EntryCheckbox wide {entry} {selected} onselect={(range) => selection.toggle(entry.id, range)} />
			<div class="min-w-0 grow pr-3 pl-1.5 desk:flex desk:pl-px">
				<div class="truncate text-base font-medium desk:text-[0.9375rem]" title={entry.name}>{entry.name}</div>
				<div class="truncate text-[0.8125rem] text-muted desk:ml-3 desk:max-w-[45%] desk:shrink-0 desk:text-[0.9375rem]">
					{folder ?? root}
				</div>
			</div>
			<button
				type="button"
				aria-label="Przywróć: {entry.name}"
				onclick={() => onrestore(entry)}
				class="relative z-10 hidden h-[34px] shrink-0 cursor-pointer rounded-[10px] px-3.5 font-semibold opacity-0 group-hover:opacity-100 hover:bg-fill focus-visible:opacity-100 desk:block"
			>
				Przywróć
			</button>
			<span class={['shrink-0 text-right text-sm desk:w-[90px] desk:text-[0.9375rem]', days < 4 ? 'font-semibold' : 'text-muted']}>
				{counted(days, 'dzień', 'dni', 'dni')}
			</span>
		</li>
	{/each}
</ul>
