<script lang="ts">
	import { DotsThree } from 'phosphor-svelte';
	import type { ComponentProps } from 'svelte';
	import type { Quote } from '#lib/gen/unisource/v2/quotes_pb.js';
	import type { Selection } from '../files/selection.svelte.js';
	import SelectionFrame, { action, tool } from '../files/SelectionFrame.svelte';
	import Menu from '../ui/Menu.svelte';

	type Props = {
		selection: Selection<Quote>;
		archived: boolean;
		/** What can be done with one quote besides archiving and deleting. */
		single: (quote: Quote) => ComponentProps<typeof Menu>['items'];
		onarchive: () => void;
		ondelete: () => void;
	};
	let { selection, archived, single, onarchive, ondelete }: Props = $props();

	const items = $derived([
		...(selection.count === 1 ? single(selection.entries[0]) : []),
		{ id: 'all', label: 'Zaznacz wszystko', run: () => selection.all() },
		{ id: 'delete', label: 'Usuń', danger: true, run: ondelete }
	]);
</script>

<SelectionFrame {selection} label="Zaznaczone wyceny">
	<Menu label="Więcej działań" {items} side="top" class={[tool, 'w-11']}>
		{#snippet trigger()}<DotsThree size={22} weight="bold" aria-hidden="true" />{/snippet}
	</Menu>
	<button type="button" onclick={onarchive} class={action}>{archived ? 'Przywróć' : 'Archiwizuj'}</button>
</SelectionFrame>
