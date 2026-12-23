<script lang="ts">
	import type { PDFDocumentProxy } from 'pdfjs-dist';
	import { onDestroy, onMount } from 'svelte';
	import { page } from '$app/state';
	import { readPdfResponse } from '#lib/quotes/pdf-preview.js';
	import PdfPage from './PdfPage.svelte';
	import Zoom from './Zoom.svelte';
	import { openZoom } from './zoom.js';

	type Props = {
		name: string;
		/** Where the file is, or the file itself. */
		source: string | Uint8Array;
		/** The address does not answer. */
		onerror?: () => void;
		/** Too large, damaged or protected with a password. */
		onunsupported: () => void;
		/** The first page is on the screen. */
		onshown?: () => void;
	};
	let { name, source, onerror, onunsupported, onshown }: Props = $props();

	/** Drawn by the app itself, because Safari on the iPhone does not scroll a PDF inside a page. */
	let pdf = $state.raw<PDFDocumentProxy>();
	let ratio = $state(Math.SQRT2);
	let close: (() => void) | undefined;
	const controller = new AbortController();

	onMount(async () => {
		try {
			const { openPdf } = await import('./pdf.js');
			let bytes: Uint8Array;
			if (typeof source === 'string') {
				const response = await fetch(source, { signal: controller.signal, cache: 'no-store', referrerPolicy: 'no-referrer' });
				if (!response.ok) return onerror?.();
				bytes = await readPdfResponse(response);
			} else {
				// Reading takes the memory away from whoever holds the file.
				bytes = source.slice();
			}
			const opened = await openPdf(bytes);
			if (controller.signal.aborted) return opened.close();
			close = opened.close;
			const { width, height } = (await opened.pdf.getPage(1)).getViewport({ scale: 1 });
			ratio = height / width;
			pdf = opened.pdf;
		} catch (cause) {
			if (controller.signal.aborted) return;
			// A broken connection, as opposed to a file that cannot be shown.
			if (cause instanceof TypeError) onerror?.();
			else onunsupported();
		}
	});
	onDestroy(() => {
		controller.abort();
		close?.();
	});
</script>

{#snippet pages(document: PDFDocumentProxy, text: boolean)}
	{#each { length: document.numPages }, index (index)}
		<PdfPage pdf={document} number={index + 1} {ratio} {text} ondrawn={index ? undefined : onshown} />
	{/each}
{/snippet}

{#if !pdf}
	<p role="status" class="grid h-60 place-items-center text-muted">Wczytuję…</p>
{:else}
	<div class="relative mx-auto grid max-w-[794px] gap-4">
		{@render pages(pdf, false)}
		<button
			type="button"
			aria-label="Powiększ dokument"
			onclick={openZoom}
			class="absolute inset-0 cursor-zoom-in rounded-lg"
		></button>
	</div>
	{#if page.state.zoom}
		<Zoom {name}>
			<div class="mx-auto grid w-[max(100%,715px)] max-w-[1200px] gap-4 px-2 pb-[max(24px,env(safe-area-inset-bottom))]">
				{@render pages(pdf, true)}
			</div>
		</Zoom>
	{/if}
{/if}
