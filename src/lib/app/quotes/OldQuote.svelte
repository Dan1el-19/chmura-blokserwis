<script lang="ts">
	import { page } from '$app/state';
	import { quotePreviewDocument } from '#lib/quotes/preview.js';
	import { openZoom } from '../files/zoom.js';
	import Zoom from '../files/Zoom.svelte';

	/** The document of a quote made before PDFs: a page, shown without any rights. */
	let { name, html }: { name: string; html: string } = $props();

	/** A sheet of A4 with its margins on the screen. */
	const WIDTH = (210 * 96) / 25.4 + 32;
	let width = $state(0);
	const scale = $derived(width / WIDTH);
	const source = $derived(quotePreviewDocument(html));
</script>

<div bind:clientWidth={width} class="relative aspect-[1/1.414] overflow-hidden rounded-[10px] bg-white shadow-pop ring-1 ring-edge">
	<iframe
		title="Dokument wyceny"
		sandbox=""
		srcdoc={source}
		tabindex="-1"
		class="block origin-top-left"
		style:width="{WIDTH}px"
		style:height="{WIDTH * 1.414}px"
		style:scale
	></iframe>
	<button type="button" aria-label="Powiększ dokument" onclick={openZoom} class="absolute inset-0 cursor-zoom-in rounded-[10px]"></button>
</div>
{#if page.state.zoom}
	<Zoom {name}>
		<iframe title="Dokument wyceny" sandbox="" srcdoc={source} class="block h-full w-full min-w-[826px]"></iframe>
	</Zoom>
{/if}
