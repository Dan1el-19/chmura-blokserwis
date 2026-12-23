<script lang="ts">
	import { onDestroy, onMount } from 'svelte';
	import { page } from '$app/state';
	import { capturePlayback, mediaKindForFilename, restorePlayback, type PlaybackSnapshot } from '#lib/media-preview.js';
	import Button from '../ui/Button.svelte';
	import FileIcon from '../ui/FileIcon.svelte';
	import PdfPreview from './PdfPreview.svelte';
	import type { Preview } from './preview.js';
	import TextPreview from './TextPreview.svelte';
	import Zoom from './Zoom.svelte';
	import { openZoom } from './zoom.js';

	type Props = {
		name: string;
		/** Asks for an address of the content; fails with a message to show. */
		load: (signal: AbortSignal) => Promise<Preview | null>;
	};
	/** One file; whoever shows it creates this anew for the next one. */
	let { name, load: ask }: Props = $props();

	/** A film gets a new address this long before the old one expires. */
	const RENEW_AHEAD_MS = 10_000;

	/** `null` when the file cannot be shown here. */
	let preview = $state.raw<Preview | null>();
	let error = $state('');
	let player = $state<HTMLMediaElement>();
	let playback: PlaybackSnapshot | undefined;
	/** The address did not work, and nothing has loaded since. */
	let failed = false;
	let timer: ReturnType<typeof setTimeout> | undefined;
	const controller = new AbortController();

	const supported = $derived(mediaKindForFilename(name) !== null);

	async function load() {
		clearTimeout(timer);
		error = '';
		try {
			const next = await ask(controller.signal);
			if (controller.signal.aborted) return;
			// Setting the same broken address again would show nothing at all.
			if (failed && next?.url === preview?.url) return fail();
			playback = next && next.contentId === preview?.contentId ? (capturePlayback(player) ?? playback) : undefined;
			preview = next;
			if (next?.expiresAt && (next.kind === 'VIDEO' || next.kind === 'AUDIO')) {
				const left = new Date(next.expiresAt).getTime() - Date.now();
				if (left > 0) timer = setTimeout(load, Math.max(left - RENEW_AHEAD_MS, left / 2));
			}
		} catch (cause) {
			if (!controller.signal.aborted) error = (cause as Error).message;
		}
	}

	/** An address can expire while the file is open, so the first failure asks for a new one. */
	function onerror() {
		if (controller.signal.aborted) return;
		if (failed) return fail();
		failed = true;
		void load();
	}

	function fail() {
		error = 'Nie udało się wczytać podglądu.';
	}

	function onloadedmetadata() {
		failed = false;
		void restorePlayback(player, playback);
		playback = undefined;
	}

	function retry() {
		failed = false;
		preview = undefined;
		void load();
	}

	onMount(() => {
		if (supported) void load();
	});

	onDestroy(() => {
		controller.abort();
		clearTimeout(timer);
		// A film taken out of the page would go on playing and loading.
		player?.pause();
		player?.removeAttribute('src');
		player?.load();
	});
</script>

{#if error}
	<div role="alert" class="flex flex-col items-start gap-3 p-5">
		<p class="text-danger">{error}</p>
		<Button onclick={retry}>Spróbuj ponownie</Button>
	</div>
{:else if supported && preview === undefined}
	<p role="status" class="grid h-60 place-items-center text-muted">Wczytuję…</p>
{:else if preview?.kind === 'IMAGE'}
	<button type="button" aria-label="Powiększ zdjęcie" onclick={openZoom} class="mx-auto block cursor-zoom-in">
		<img
			src={preview.url}
			alt={name}
			{onerror}
			onload={() => (failed = false)}
			class="max-h-(--preview-height) max-w-full object-contain"
		/>
	</button>
	{#if page.state.zoom}
		<Zoom {name}>
			<img src={preview.url} alt={name} class="mx-auto max-w-[max(100%,1200px)]" />
		</Zoom>
	{/if}
{:else if preview?.kind === 'PDF'}
	{#key preview.url}
		<div class="p-(--pdf-margin,12px)">
			<PdfPreview {name} source={preview.url} {onerror} onunsupported={() => (preview = null)} />
		</div>
	{/key}
{:else if preview?.kind === 'TEXT'}
	{#key preview.url}<TextPreview url={preview.url} />{/key}
{:else if preview?.kind === 'VIDEO'}
	<!-- svelte-ignore a11y_media_has_caption -->
	<video
		bind:this={player}
		src={preview.url}
		aria-label="Film: {name}"
		controls
		playsinline
		preload="metadata"
		{onerror}
		{onloadedmetadata}
		class="mx-auto max-h-(--preview-height) max-w-full"
	></video>
{:else if preview?.kind === 'AUDIO'}
	<div class="grid min-h-40 place-items-center p-5">
		<audio
			bind:this={player}
			src={preview.url}
			aria-label="Nagranie: {name}"
			controls
			preload="metadata"
			{onerror}
			{onloadedmetadata}
			class="w-full"
		></audio>
	</div>
{:else}
	<div class="flex h-60 flex-col items-center justify-center gap-4 p-5 text-center text-muted">
		<FileIcon {name} folder={false} size={64} />
		<p>Tego pliku nie da się tu obejrzeć.</p>
	</div>
{/if}
