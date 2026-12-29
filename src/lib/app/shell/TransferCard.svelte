<script lang="ts">
	import { getTransfers } from '../data/transfers.svelte.js';
	import { pop } from '../ui/motion.js';
	import DirectBadge from '../ui/DirectBadge.svelte';
	import { cardDetails, cardText } from './transfer-text.js';

	let { phone = false }: { phone?: boolean } = $props();

	const transfers = getTransfers();
	const text = $derived(cardText(transfers));
	const details = $derived(cardDetails(transfers));
</script>

{#if text}
	<button
		type="button"
		data-transfer-card
		transition:pop={{ from: 0.97, y: phone ? 20 : 0 }}
		onclick={() => (transfers.open = true)}
		class={[
			'cursor-pointer text-left',
			phone
				? 'card fixed right-24 left-5 z-20 min-h-[60px] rounded-[22px] glass px-[18px] pt-[11px] pb-3'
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
			<span class="mt-2 flex h-5 items-center justify-between gap-2 text-sm text-muted tabular-nums">
				<span class="truncate">{details.text}</span>
				{#if details.direct}<DirectBadge />{/if}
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
	/* A bar takes the bottom of the screen. */
	:global(body:has([data-bottom-bar])) .card {
		right: 20px;
		bottom: calc(96px + env(safe-area-inset-bottom));
	}
</style>
