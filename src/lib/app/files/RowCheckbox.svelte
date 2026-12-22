<script lang="ts">
	import { Check } from 'phosphor-svelte';
	import { EntryKind, type Entry } from '#lib/gen/unisourcecfl/catalog/v1/catalog_pb.js';
	import FileIcon from '../ui/FileIcon.svelte';

	type Props = {
		entry: Entry;
		selected: boolean;
		onselect: (range: boolean) => void;
		/** A click anywhere in the row, which has to be the nearest positioned element, also selects. */
		wide?: boolean;
	};
	let { entry, selected, onselect, wide = false }: Props = $props();

	const folder = $derived(entry.kind === EntryKind.FOLDER);
</script>

<!-- The icon turns into a checkbox under the pointer, with the keyboard and once selected. -->
<label
	class={[
		'grid h-[60px] shrink-0 cursor-pointer place-items-center select-none desk:h-11 desk:w-[45px]',
		wide ? 'w-[46px] after:absolute after:inset-0' : 'relative z-10'
	]}
>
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
