<script lang="ts">
	import type { Entry } from '#lib/gen/unisourcecfl/catalog/v1/catalog_pb.js';
	import Button from '../ui/Button.svelte';
	import Dialog from '../ui/Dialog.svelte';
	import { counted } from '../ui/plural.js';

	type Props = { entries: Entry[]; run: () => Promise<void>; onclose: () => void };
	let { entries, run, onclose }: Props = $props();

	let busy = $state(false);

	async function confirm() {
		if (busy) return;
		busy = true;
		await run();
		onclose();
	}
</script>

<Dialog bind:open={() => true, (open) => open || onclose()} title="Usunąć na zawsze?">
	<p class="-mt-2.5 text-muted wrap-anywhere">
		{entries.length === 1 ? `„${entries[0].name}”` : counted(entries.length, 'element', 'elementy', 'elementów')}. Tego nie da się cofnąć.
	</p>
	{#snippet footer()}
		<Button variant="outline" onclick={onclose}>Anuluj</Button>
		<Button variant="outline" class="text-danger!" disabled={busy} onclick={confirm}>Usuń na zawsze</Button>
	{/snippet}
</Dialog>
