<script lang="ts">
	import { EntryKind } from '#lib/gen/unisourcecfl/catalog/v1/catalog_pb.js';
	import type { ConflictChoice, UploadTask } from '#lib/upload-manager.svelte.js';
	import Button from '../ui/Button.svelte';
	import Dialog from '../ui/Dialog.svelte';

	type Props = {
		task: UploadTask;
		/** Set when the name is held by an unfinished upload and not by a file in the folder. */
		upload?: { interrupted: boolean; resumable: boolean };
		choose: (choice: ConflictChoice) => void;
		onclose: () => void;
	};
	let { task, upload, choose, onclose }: Props = $props();

	const isFolder = $derived(task.conflictEntry?.kind === EntryKind.FOLDER);
</script>

<Dialog
	bind:open={() => true, (open) => open || onclose()}
	title={upload?.interrupted ? 'Ten plik nie został przesłany do końca' : 'Ta nazwa jest już zajęta'}
>
	<div class="flex flex-col gap-2 wrap-anywhere">
		{#if upload?.interrupted}
			<p>
				Przesyłanie pliku <strong class="font-semibold">{task.name}</strong> do: {task.target.label} zostało przerwane.
			</p>
			{#if !upload.resumable}<p class="text-muted">Wybrany plik ma inny rozmiar niż tamten.</p>{/if}
		{:else if upload}
			<p>
				Plik <strong class="font-semibold">{task.name}</strong> jest właśnie przesyłany do: {task.target.label}.
			</p>
			<p class="text-muted">„Zastąp” przerwie tamto przesyłanie.</p>
		{:else}
			<p>
				{isFolder ? 'Folder' : 'Plik'}
				<strong class="font-semibold">{task.name}</strong>
				już jest w: {task.target.label}.
			</p>
			{#if !isFolder}<p class="text-muted">Zastąpiony plik zniknie.</p>{/if}
		{/if}
		{#if task.error}<p role="alert" class="text-danger">{task.error}</p>{/if}
	</div>
	{#snippet footer()}
		<Button onclick={() => choose('skip')}>Pomiń</Button>
		{#if !isFolder}
			<Button onclick={() => choose('replace')}>{upload?.interrupted ? 'Wyślij od nowa' : 'Zastąp'}</Button>
		{/if}
		{#if upload?.resumable}
			<Button variant="accent" onclick={() => choose('resume')}>Dokończ</Button>
		{:else}
			<Button variant="accent" onclick={() => choose('keep')}>Zachowaj oba</Button>
		{/if}
	{/snippet}
</Dialog>
