<script lang="ts">
	import { storageErrorMessage } from '#lib/storage-error.js';
	import Button from '../ui/Button.svelte';
	import Dialog from '../ui/Dialog.svelte';
	import Field from '../ui/Field.svelte';
	import { splitName } from './format.js';

	type Props = {
		title: string;
		action: string;
		name?: string;
		/** The part after the last dot is left out of the initial selection. */
		file?: boolean;
		/** While it runs the window waits; its error is shown and the text stays. */
		run: (name: string) => Promise<unknown> | void;
		onclose: () => void;
	};
	let { title, action, name = '', file = false, run, onclose }: Props = $props();

	const id = $props.id();
	// The window opens anew for every entry.
	// svelte-ignore state_referenced_locally
	let text = $state(name);
	let error = $state('');
	let busy = $state(false);

	const selectStem = (input: HTMLInputElement) => {
		input.focus();
		input.setSelectionRange(0, file ? splitName(name).stem.length : name.length);
	};

	async function onsubmit(event: SubmitEvent) {
		event.preventDefault();
		const trimmed = text.trim();
		if (busy || !trimmed) return;
		busy = true;
		error = '';
		try {
			await run(trimmed);
			onclose();
		} catch (cause) {
			error = storageErrorMessage(cause);
		} finally {
			busy = false;
		}
	}
</script>

<Dialog bind:open={() => true, (open) => open || onclose()} {title}>
	<form {id} {onsubmit} class="flex flex-col gap-3">
		<Field label="Nazwa" bind:value={text} autocomplete="off" maxlength={255} aria-invalid={error !== ''} {@attach selectStem} />
		{#if error}<p role="alert" class="text-sm text-danger">{error}</p>{/if}
	</form>
	{#snippet footer()}
		<Button onclick={onclose}>Anuluj</Button>
		<Button type="submit" form={id} variant="accent" disabled={busy || !text.trim()}>{action}</Button>
	{/snippet}
</Dialog>
