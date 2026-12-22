<script lang="ts">
	import { DotsThree, DownloadSimple, X } from 'phosphor-svelte';
	import { EntryKind, type Entry } from '#lib/gen/unisourcecfl/catalog/v1/catalog_pb.js';
	import { isForPage } from '../shortcuts.js';
	import Menu from '../ui/Menu.svelte';
	import { countLabel, type Selection } from './selection.svelte.js';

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

	const tool =
		'flex h-[50px] shrink-0 cursor-pointer items-center justify-center rounded-[21px] font-semibold hover:bg-fill desk:h-[38px] desk:rounded-[9px]';

	function onkeydown(event: KeyboardEvent) {
		if (!isForPage(event) || event.altKey || event.shiftKey) return;
		const key = event.key.toLowerCase();
		if (event.ctrlKey || event.metaKey) {
			if (key !== 'a') return;
			event.preventDefault();
			selection.all();
		} else if (key === 'escape') selection.clear();
		else if (key === 'p' && downloadable) ondownload();
		else if (key === 'u' && single) {
			// Otherwise the letter lands in the window that opens.
			event.preventDefault();
			onshare(single);
		}
	}
</script>

<svelte:window {onkeydown} />

{#if selection.count}
	<div
		role="toolbar"
		aria-label="Zaznaczone pliki"
		data-selection-bar
		class="bar fixed inset-x-3 z-20 flex items-center rounded-[27px] bg-glass p-1.5 shadow-pop ring-1 ring-edge backdrop-blur-[14px] backdrop-saturate-[1.8] ring-inset desk:right-auto desk:left-[calc(50%+132px)] desk:-translate-x-1/2 desk:gap-0.5 desk:rounded-2xl"
	>
		<button type="button" aria-label="Wyczyść zaznaczenie" onclick={() => selection.clear()} class={[tool, 'w-11 desk:w-10']}>
			<X size={16} weight="bold" aria-hidden="true" />
		</button>
		<span class="min-w-0 grow truncate text-sm desk:pr-4 desk:pl-1 desk:text-[0.9375rem]">{countLabel(selection.count)}</span>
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
				class="ml-0.5 h-[50px] shrink-0 cursor-pointer rounded-[21px] bg-accent px-5 font-semibold text-on-accent hover:brightness-110 desk:ml-1 desk:h-[38px] desk:rounded-[10px] desk:px-4"
			>
				Udostępnij
			</button>
		{/if}
	</div>
{/if}

<style>
	.bar {
		bottom: calc(22px + env(safe-area-inset-bottom));
	}
	@media (min-width: 900px) {
		.bar {
			bottom: 26px;
		}
	}
	@media (prefers-reduced-motion: no-preference) {
		.bar {
			animation: rise 0.18s cubic-bezier(0.2, 0.8, 0.2, 1);
		}
	}
	@keyframes rise {
		from {
			opacity: 0;
			translate: 0 12px;
		}
	}
</style>
