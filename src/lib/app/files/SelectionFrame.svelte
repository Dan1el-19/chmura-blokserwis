<script module lang="ts">
	/** The look of a plain button and of the main one in the bar. */
	export const tool =
		'flex h-[50px] shrink-0 cursor-pointer items-center justify-center rounded-[21px] font-semibold hover:bg-fill desk:h-[38px] desk:rounded-[9px]';
	export const action =
		'ml-0.5 h-[50px] shrink-0 cursor-pointer rounded-[21px] bg-accent px-5 font-semibold text-on-accent hover:brightness-110 desk:ml-1 desk:h-[38px] desk:rounded-[10px] desk:px-4';
</script>

<script lang="ts" generics="Item extends { id: string }">
	import { X } from 'phosphor-svelte';
	import type { Snippet } from 'svelte';
	import { isForPage } from '../shortcuts.js';
	import { countLabel, type Selection } from './selection.svelte.js';

	/** The bar at the bottom that shows how much is selected; `children` are the actions. */
	type Props = { selection: Selection<Item>; label?: string; children: Snippet };
	let { selection, label = 'Zaznaczone pliki', children }: Props = $props();

	function onkeydown(event: KeyboardEvent) {
		if (!isForPage(event) || event.altKey || event.shiftKey) return;
		const key = event.key.toLowerCase();
		if ((event.ctrlKey || event.metaKey) && key === 'a') {
			event.preventDefault();
			selection.all();
		} else if (key === 'escape') selection.clear();
	}
</script>

<svelte:window {onkeydown} />

{#if selection.count}
	<div
		role="toolbar"
		aria-label={label}
		data-bottom-bar
		class="bar fixed inset-x-3 z-20 flex items-center rounded-[27px] bg-glass p-1.5 shadow-pop ring-1 ring-edge backdrop-blur-[14px] backdrop-saturate-[1.8] ring-inset desk:right-auto desk:left-[calc(50%+132px)] desk:-translate-x-1/2 desk:gap-0.5 desk:rounded-2xl"
	>
		<button type="button" aria-label="Wyczyść zaznaczenie" onclick={() => selection.clear()} class={[tool, 'w-11 desk:w-10']}>
			<X size={16} weight="bold" aria-hidden="true" />
		</button>
		<span class="min-w-0 grow truncate text-sm desk:pr-4 desk:pl-1 desk:text-[0.9375rem]">{countLabel(selection.count)}</span>
		{@render children()}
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
