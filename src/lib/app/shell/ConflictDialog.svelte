<script lang="ts">
	import { EntryKind } from '#lib/gen/unisourcecfl/catalog/v1/catalog_pb.js';
	import type { UploadTask } from '#lib/upload-manager.svelte.js';
	import Button from '../ui/Button.svelte';
	import Dialog from '../ui/Dialog.svelte';

	type Props = { task: UploadTask; choose: (choice: 'keep' | 'replace' | 'skip') => void; onclose: () => void };
	let { task, choose, onclose }: Props = $props();

	const kind = $derived(task.conflictEntry?.kind);
</script>

<Dialog bind:open={() => true, (open) => open || onclose()} title="Ta nazwa jest już zajęta">
	<div class="flex flex-col gap-2 wrap-anywhere">
		<p>
			{kind === EntryKind.FOLDER ? 'Folder' : 'Plik'}
			<strong class="font-semibold">{task.name}</strong>
			już jest w: {task.target.label}.
		</p>
		{#if kind === EntryKind.FILE}<p class="text-muted">Zastąpiony plik zniknie.</p>{/if}
		{#if task.error}<p role="alert" class="text-danger">{task.error}</p>{/if}
	</div>
	{#snippet footer()}
		<Button onclick={() => choose('skip')}>Pomiń</Button>
		{#if kind === EntryKind.FILE}<Button onclick={() => choose('replace')}>Zastąp</Button>{/if}
		<Button variant="accent" onclick={() => choose('keep')}>Zachowaj oba</Button>
	{/snippet}
</Dialog>
