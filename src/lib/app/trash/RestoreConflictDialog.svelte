<script lang="ts">
	import { EntryKind } from '#lib/gen/unisourcecfl/catalog/v1/catalog_pb.js';
	import type { ClashChoice, NameClash } from '../data/changes.svelte.js';
	import Button from '../ui/Button.svelte';
	import Dialog from '../ui/Dialog.svelte';

	/** Closing the window leaves the entry in the trash. */
	type Props = { clash: NameClash; choose: (choice: ClashChoice) => void; onclose: () => void };
	let { clash, choose, onclose }: Props = $props();

	const { entry, occupant } = $derived(clash);
	const replaceable = $derived(entry.kind === EntryKind.FILE && occupant?.kind === EntryKind.FILE);
</script>

<Dialog
	bind:open={() => true, (open) => open || onclose()}
	title={occupant?.kind === EntryKind.FOLDER ? 'Ten folder już tam jest' : 'Ten plik już tam jest'}
>
	<p class="-mt-2.5 text-muted wrap-anywhere">W folderze jest już „{occupant?.name ?? entry.name}”.</p>
	{#snippet footer()}
		{#if replaceable}
			<Button variant="outline" class="text-danger!" onclick={() => choose('replace')}>Zastąp</Button>
		{:else}
			<Button variant="outline" onclick={onclose}>Anuluj</Button>
		{/if}
		<Button variant="solid" onclick={() => choose('both')}>Zachowaj oba</Button>
	{/snippet}
</Dialog>
