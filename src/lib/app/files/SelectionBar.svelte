<script lang="ts">
	import { DotsThree, DownloadSimple } from 'phosphor-svelte';
	import { EntryKind, type Entry } from '#lib/gen/unisourcecfl/catalog/v1/catalog_pb.js';
	import { isForPage } from '../shortcuts.js';
	import Menu from '../ui/Menu.svelte';
	import type { Selection } from './selection.svelte.js';
	import SelectionFrame, { action, tool } from './SelectionFrame.svelte';

	type Props = {
		selection: Selection;
		ondownload: () => void;
		onshare: (entry: Entry) => void;
		onrename: (entry: Entry) => void;
		onmove: () => void;
		ondetails: (entry: Entry) => void;
		ontrash: () => void;
	};
	let { selection, ondownload, onshare, onrename, onmove, ondetails, ontrash }: Props = $props();

	const downloadable = $derived(selection.entries.some((entry) => entry.kind !== EntryKind.FOLDER));
	const single = $derived(selection.count === 1 ? selection.entries[0] : undefined);
	const items = $derived([
		...(single ? [{ id: 'rename', label: 'Zmień nazwę', run: () => onrename(single) }] : []),
		{ id: 'move', label: 'Przenieś', run: onmove },
		...(single ? [{ id: 'details', label: 'Szczegóły', run: () => ondetails(single) }] : []),
		{ id: 'all', label: 'Zaznacz wszystko', run: () => selection.all() },
		{ id: 'trash', label: 'Do kosza', danger: true, run: ontrash }
	]);

	function onkeydown(event: KeyboardEvent) {
		if (!isForPage(event) || event.altKey || event.shiftKey || event.ctrlKey || event.metaKey) return;
		const key = event.key.toLowerCase();
		if (key === 'p' && downloadable) ondownload();
		else if (key === 'u' && single) {
			// Otherwise the letter lands in the window that opens.
			event.preventDefault();
			onshare(single);
		}
	}
</script>

<svelte:window {onkeydown} />

<SelectionFrame {selection}>
	{#if downloadable}
		<button type="button" aria-label="Pobierz" onclick={ondownload} class={[tool, 'w-11 desk:w-auto desk:gap-2 desk:px-3']}>
			<DownloadSimple size={20} weight="bold" class="desk:hidden" aria-hidden="true" />
			<span class="hidden desk:inline">Pobierz</span>
			<kbd class="hidden rounded-[5px] px-[5px] font-sans text-xs leading-[1.125rem] font-normal text-muted inset-ring inset-ring-edge desk:inline" aria-hidden="true">P</kbd>
		</button>
	{/if}
	<Menu label="Więcej działań" {items} side="top" class={[tool, 'w-11 desk:w-11']}>
		{#snippet trigger()}<DotsThree size={22} weight="bold" aria-hidden="true" />{/snippet}
	</Menu>
	{#if single}
		<button
			type="button"
			onclick={() => onshare(single)}
			class={action}
		>
			Udostępnij
		</button>
	{/if}
</SelectionFrame>
