<script lang="ts">
	import { getTransfers } from '../data/transfers.svelte.js';
	import { cardText } from './transfer-text.js';

	let { phone = false }: { phone?: boolean } = $props();

	const transfers = getTransfers();
	const text = $derived(cardText(transfers));
</script>

{#if text}
	<button
		type="button"
		data-transfer-card
		onclick={() => (transfers.open = true)}
		class={[
			'cursor-pointer text-left',
			phone
				? 'card fixed right-24 left-5 z-20 min-h-[60px] rounded-[22px] bg-pop px-[18px] pt-[11px] pb-3 shadow-pop ring-1 ring-edge backdrop-blur-xl'
				: 'mb-3 w-full shrink-0 rounded-2xl bg-fill px-4 pt-3.5 pb-4'
		]}
	>
		<span class="flex justify-between gap-2 font-semibold">
			{text}
			{#if transfers.running.length}<span class="font-normal text-muted">{transfers.progress}%</span>{/if}
		</span>
		{#if transfers.running.length}
			<span class="mt-2.5 block h-[5px] overflow-hidden rounded-[3px] bg-line">
				<span class="block h-full rounded-[3px] bg-focus" style:width="{transfers.progress}%"></span>
			</span>
		{:else}
			<span class="block text-sm text-muted">Pokaż pliki</span>
		{/if}
	</button>
{/if}

<style>
	.card {
		bottom: calc(26px + env(safe-area-inset-bottom));
	}
	/* The selection bar takes the bottom of the screen. */
	:global(body:has([data-selection-bar])) .card {
		right: 20px;
		bottom: calc(96px + env(safe-area-inset-bottom));
	}
</style>
