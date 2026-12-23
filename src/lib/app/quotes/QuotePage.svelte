<script lang="ts">
	import { goto } from '$app/navigation';
	import NewQuote from './NewQuote.svelte';
	import OpenQuote from './OpenQuote.svelte';
	import { quoteHref } from '../paths.js';

	let { id }: { id: string } = $props();

	/** The sheet chosen before its quote was made. */
	let chosen = $state.raw<{ id: string; sheet: File }>();

	async function open(id: string, sheet?: File) {
		chosen = sheet && { id, sheet };
		await goto(`${quoteHref(id)}?step=${sheet ? 'import' : 'review&edit=1'}`, { replace: true });
	}
</script>

{#if id === 'nowa'}
	<NewQuote oncreated={open} />
{:else}
	{#key id}<OpenQuote {id} sheet={chosen?.id === id ? chosen.sheet : undefined} />{/key}
{/if}
