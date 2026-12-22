<script lang="ts">
	import { storageErrorMessage } from '#lib/storage-error.js';
	import Button from './Button.svelte';

	/** Says why something did not load and lets the person try again. */
	let { error, busy, retry }: { error: unknown; busy: boolean; retry: () => void } = $props();
</script>

<div role="alert" class="flex flex-col items-start gap-3 py-8 desk:px-2.5">
	<p class="wrap-anywhere text-danger">{storageErrorMessage(error)}</p>
	<Button disabled={busy} onclick={retry}>Spróbuj ponownie</Button>
</div>
