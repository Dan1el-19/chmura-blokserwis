<script lang="ts">
	import { create } from '@bufbuild/protobuf';
	import { timestampDate } from '@bufbuild/protobuf/wkt';
	import { onDestroy } from 'svelte';
	import { catalog } from '#lib/api.js';
	import {
		GetPreviewRequestSchema,
		PreviewMediaKind,
		type Entry,
		type GetPreviewResponse
	} from '#lib/gen/unisourcecfl/catalog/v1/catalog_pb.js';
	import { capturePlayback, mediaKindForFilename, restorePlayback, type PlaybackSnapshot } from '#lib/media-preview.js';
	import { storageErrorMessage } from '#lib/storage-error.js';
	import Button from '../ui/Button.svelte';
	import FileIcon from '../ui/FileIcon.svelte';
	import TextPreview from './TextPreview.svelte';

	/** One file; the window creates it anew for the next one. */
	let { file }: { file: Entry } = $props();

	/** A film gets a new address this long before the old one expires. */
	const RENEW_AHEAD_MS = 10_000;

	let preview = $state.raw<GetPreviewResponse>();
	let error = $state('');
	let player = $state<HTMLMediaElement>();
	let playback: PlaybackSnapshot | undefined;
	/** The address did not work, and nothing has loaded since. */
	let failed = false;
	let timer: ReturnType<typeof setTimeout> | undefined;
	const controller = new AbortController();

	const supported = $derived(mediaKindForFilename(file.name) !== null);

	async function load() {
		clearTimeout(timer);
		error = '';
		try {
			const next = await catalog.getPreview(
				create(GetPreviewRequestSchema, { spaceId: file.spaceId, entryId: file.id }),
				{ signal: controller.signal }
			);
			// Setting the same broken address again would show nothing at all.
			if (failed && next.url === preview?.url) return fail();
			playback = next.contentId === preview?.contentId ? (capturePlayback(player) ?? playback) : undefined;
			preview = next;
			if (next.expiresAt && (next.mediaKind === PreviewMediaKind.VIDEO || next.mediaKind === PreviewMediaKind.AUDIO)) {
				const left = timestampDate(next.expiresAt).getTime() - Date.now();
				if (left > 0) timer = setTimeout(load, Math.max(left - RENEW_AHEAD_MS, left / 2));
			}
		} catch (cause) {
			if (!controller.signal.aborted) error = storageErrorMessage(cause);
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

	// svelte-ignore state_referenced_locally
	if (supported) void load();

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
{:else if supported && !preview}
	<p role="status" class="grid h-60 place-items-center text-muted">Wczytuję…</p>
{:else if preview?.mediaKind === PreviewMediaKind.IMAGE}
	<img
		src={preview.url}
		alt={file.name}
		{onerror}
		onload={() => (failed = false)}
		class="mx-auto max-h-(--preview-height) max-w-full object-contain"
	/>
{:else if preview?.mediaKind === PreviewMediaKind.PDF}
	<iframe
		title="Podgląd PDF: {file.name}"
		src={preview.url}
		sandbox="allow-scripts allow-same-origin"
		referrerpolicy="no-referrer"
		class="block h-(--preview-height) w-full"
	></iframe>
{:else if preview?.mediaKind === PreviewMediaKind.TEXT}
	{#key preview.url}<TextPreview url={preview.url} />{/key}
{:else if preview?.mediaKind === PreviewMediaKind.VIDEO}
	<!-- svelte-ignore a11y_media_has_caption -->
	<video
		bind:this={player}
		src={preview.url}
		aria-label="Film: {file.name}"
		controls
		playsinline
		preload="metadata"
		{onerror}
		{onloadedmetadata}
		class="mx-auto max-h-(--preview-height) max-w-full"
	></video>
{:else if preview?.mediaKind === PreviewMediaKind.AUDIO}
	<div class="grid min-h-40 place-items-center p-5">
		<audio
			bind:this={player}
			src={preview.url}
			aria-label="Nagranie: {file.name}"
			controls
			preload="metadata"
			{onerror}
			{onloadedmetadata}
			class="w-full"
		></audio>
	</div>
{:else}
	<div class="flex h-60 flex-col items-center justify-center gap-4 p-5 text-center text-muted">
		<FileIcon name={file.name} folder={false} size={64} />
		<p>Tego pliku nie da się tu obejrzeć.</p>
	</div>
{/if}
