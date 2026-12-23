<script lang="ts">
	import type { Quote } from '#lib/gen/unisource/v2/quotes_pb.js';
	import Button from '../ui/Button.svelte';
	import Dialog from '../ui/Dialog.svelte';
	import { counted } from '../ui/plural.js';

	type Props = { quotes: Quote[]; run: () => Promise<void>; onclose: () => void };
	let { quotes, run, onclose }: Props = $props();

	let busy = $state(false);
	const numbers = $derived(quotes.flatMap(({ number }) => number || []));
	const what = $derived(
		quotes.length === 1 ? `„${quotes[0].draft?.title || 'Wycena'}”` : counted(quotes.length, 'wycena', 'wyceny', 'wycen')
	);

	async function confirm() {
		if (busy) return;
		busy = true;
		await run();
		onclose();
	}
</script>

<Dialog bind:open={() => true, (open) => open || onclose()} title="Usunąć na zawsze?">
	<div class="-mt-2.5 grid gap-2.5 text-muted wrap-anywhere">
		<p>{what}. Tego nie da się cofnąć.</p>
		{#if numbers.length}
			<p>
				{numbers.length === 1 ? 'Zatwierdzona wycena zniknie' : 'Zatwierdzone wyceny znikną'} razem z PDF:
				<span class="text-ink">{numbers.slice(0, 5).join(', ')}{numbers.length > 5 ? ` i ${numbers.length - 5} więcej` : ''}</span>.
			</p>
		{/if}
	</div>
	{#snippet footer()}
		<Button variant="outline" onclick={onclose}>Anuluj</Button>
		<Button variant="outline" class="text-danger!" disabled={busy} onclick={confirm}>Usuń na zawsze</Button>
	{/snippet}
</Dialog>
