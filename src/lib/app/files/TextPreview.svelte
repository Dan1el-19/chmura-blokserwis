<script lang="ts">
	import { onDestroy } from 'svelte';
	import { readTextPreview } from '#lib/text-preview.js';
	import Button from '../ui/Button.svelte';

	let { url }: { url: string } = $props();

	const controller = new AbortController();
	onDestroy(() => controller.abort());
	let content = $state.raw<{ text: string; truncated: boolean }>();
	let failed = $state(false);

	async function read() {
		failed = false;
		try {
			content = await readTextPreview(url, controller.signal);
		} catch {
			failed = !controller.signal.aborted;
		}
	}
	void read();
</script>

{#if failed}
	<div role="alert" class="flex flex-col items-start gap-3 p-5">
		<p class="text-danger">Nie udało się wczytać podglądu.</p>
		<Button onclick={read}>Spróbuj ponownie</Button>
	</div>
{:else if !content}
	<p role="status" class="p-5 text-muted">Wczytuję…</p>
{:else}
	{#if content.text}
		<!-- svelte-ignore a11y_no_noninteractive_tabindex (lets the keyboard scroll the text) -->
		<pre tabindex="0" class="p-5 font-mono text-sm break-words whitespace-pre-wrap">{content.text}</pre>
	{:else}
		<p class="p-5 text-muted">Ten plik jest pusty.</p>
	{/if}
	{#if content.truncated}
		<p class="px-5 pb-5 font-medium">Podgląd skrócono. Pobierz plik, aby zobaczyć całość.</p>
	{/if}
{/if}
