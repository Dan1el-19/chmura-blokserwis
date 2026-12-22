<script lang="ts">
	import { CaretDown } from 'phosphor-svelte';
	import type { FileType, SortBy } from '../data/catalog.js';
	import Menu from '../ui/Menu.svelte';
	import { SORT_LABELS, TYPE_LABELS, type SortChoice } from './sort.svelte.js';

	let { sort }: { sort: SortChoice } = $props();

	const { by, fileType } = $derived(sort.value);
	const label = $derived(
		[by === 'MODIFIED_AT' ? 'Data' : SORT_LABELS[by], fileType !== 'ALL' && TYPE_LABELS[fileType]]
			.filter(Boolean)
			.join(', ')
	);
	const items = $derived([
		...(Object.keys(SORT_LABELS) as SortBy[]).map((id) => ({
			id,
			label: SORT_LABELS[id],
			checked: id === by,
			run: () => sort.choose(id)
		})),
		...(Object.keys(TYPE_LABELS) as FileType[]).map((id) => ({
			id: `typ-${id}`,
			label: TYPE_LABELS[id],
			checked: id === fileType,
			section: id === 'ALL',
			run: () => sort.filter(id)
		}))
	]);
</script>

<Menu
	label="Sortowanie i rodzaj plików: {label}"
	{items}
	class="h-11 shrink-0 gap-[7px] rounded-[14px] px-3 text-sm font-medium tracking-normal text-muted hover:bg-fill desk:h-10"
>
	{#snippet trigger()}{label}<CaretDown size={12} weight="bold" aria-hidden="true" />{/snippet}
</Menu>
