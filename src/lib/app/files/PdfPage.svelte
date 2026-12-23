<script lang="ts">
	import type { PDFDocumentProxy, RenderTask, TextLayer as Text } from 'pdfjs-dist';

	type Props = {
		pdf: PDFDocumentProxy;
		number: number;
		/** Height to width, until the page tells its own. */
		ratio: number;
		/** Whether the text can be selected and read aloud. */
		text: boolean;
		ondrawn?: () => void;
	};
	let { pdf, number, ratio, text, ondrawn }: Props = $props();

	/** Phones refuse to draw a larger canvas. */
	const MAX_PIXELS = 16_000_000;

	let width = $state(0);
	let near = $state(false);
	let ownRatio = $state<number>();
	let failed = $state(false);
	let canvas: HTMLCanvasElement;
	let layer = $state<HTMLDivElement>();

	function watch(node: HTMLElement) {
		const observer = new IntersectionObserver(([entry]) => (near = entry.isIntersecting), {
			rootMargin: '100% 0px',
			scrollMargin: '100% 0px'
		});
		observer.observe(node);
		return () => observer.disconnect();
	}

	// Only pages close to the screen are drawn; a long document would not fit in memory.
	$effect(() => {
		if (!near || !width) return;
		const [target, over, shownWidth] = [canvas, layer, width];
		let left = false;
		let drawing: RenderTask | undefined;
		let writing: Text | undefined;
		void (async () => {
			try {
				const [page, { TextLayer }] = await Promise.all([pdf.getPage(number), import('./pdf.js')]);
				if (left) return;
				const natural = page.getViewport({ scale: 1 });
				ownRatio = natural.height / natural.width;
				const viewport = page.getViewport({ scale: shownWidth / natural.width });
				const density = Math.min(
					Math.max(devicePixelRatio, 1) * 1.5,
					Math.sqrt(MAX_PIXELS / (viewport.width * viewport.height))
				);
				target.width = Math.floor(viewport.width * density);
				target.height = Math.floor(viewport.height * density);
				drawing = page.render({ canvas: target, viewport, transform: [density, 0, 0, density, 0, 0] });
				if (over) {
					over.style.setProperty('--total-scale-factor', String(viewport.scale));
					writing = new TextLayer({ textContentSource: page.streamTextContent(), container: over, viewport });
				}
				await Promise.all([drawing.promise, writing?.render()]);
				failed = false;
				ondrawn?.();
			} catch {
				if (!left) failed = true;
			}
		})();
		return () => {
			left = true;
			drawing?.cancel();
			writing?.cancel();
			target.width = target.height = 0;
			over?.replaceChildren();
		};
	});
</script>

<div
	bind:clientWidth={width}
	{@attach watch}
	role="group"
	aria-label="Strona {number}"
	class="relative overflow-hidden rounded-lg bg-white shadow-pop ring-1 ring-edge"
	style:aspect-ratio={1 / (ownRatio ?? ratio)}
>
	<canvas bind:this={canvas} width="0" height="0" class="absolute inset-0 size-full"></canvas>
	{#if text}<div bind:this={layer} class="text"></div>{/if}
	{#if failed}
		<p role="alert" class="absolute inset-0 grid place-items-center p-5 text-center text-black">
			Nie udało się wyświetlić strony {number}.
		</p>
	{/if}
</div>

<style>
	/* PDF.js places each piece of text over its picture and needs these rules. */
	.text {
		--min-font-size: 1;
		--text-scale-factor: calc(var(--total-scale-factor) * var(--min-font-size));
		--min-font-size-inv: calc(1 / var(--min-font-size));
		position: absolute;
		inset: 0;
		overflow: clip;
		line-height: 1;
		text-align: initial;
		transform-origin: 0 0;
	}
	.text :global(:is(span, br)) {
		position: absolute;
		color: transparent;
		white-space: pre;
		cursor: text;
		transform-origin: 0 0;
	}
	.text :global(span:not(.markedContent)) {
		--font-height: 0;
		--scale-x: 1;
		--rotate: 0deg;
		font-size: calc(var(--text-scale-factor) * var(--font-height));
		transform: rotate(var(--rotate)) scaleX(var(--scale-x)) scale(var(--min-font-size-inv));
	}
	.text :global(.markedContent) {
		display: contents;
	}
	.text :global(::selection) {
		background: var(--c-selection);
	}
</style>
