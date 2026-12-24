<script module lang="ts">
	/** Downloads with the same number count once against the limit of the link. */
	export const SAME_DOWNLOAD_MS = 5000;
</script>

<script lang="ts">
	import { onDestroy, onMount, type Snippet } from 'svelte';
	import { resolve } from '$app/paths';

	type Props = {
		address: string;
		/** A file of a shared folder. */
		file?: string;
		onstart: () => void;
		/** Holds the submit button. */
		children: Snippet;
	};
	let { address, file, onstart, children }: Props = $props();

	let requestId = $state('');
	let timer: ReturnType<typeof setTimeout> | undefined;

	onMount(() => {
		requestId = crypto.randomUUID();
	});
	onDestroy(() => clearTimeout(timer));

	function onsubmit() {
		onstart();
		timer ??= setTimeout(() => {
			timer = undefined;
			requestId = crypto.randomUUID();
		}, SAME_DOWNLOAD_MS);
	}
</script>

<form method="GET" action={resolve('/s/[address]/download', { address })} data-sveltekit-reload {onsubmit}>
	{#if file}<input type="hidden" name="file" value={file} />{/if}
	{#if requestId}<input type="hidden" name="requestId" value={requestId} />{/if}
	{@render children()}
</form>
