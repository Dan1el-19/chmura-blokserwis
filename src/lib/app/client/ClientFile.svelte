<script lang="ts">
	import { DownloadSimple } from 'phosphor-svelte';
	import { mediaKindForFilename } from '#lib/media-preview.js';
	import type { SharedFile, SharedPreview } from '#lib/share.js';
	import { formatSize } from '../files/format.js';
	import PreviewContent from '../files/PreviewContent.svelte';
	import Button from '../ui/Button.svelte';
	import FileIcon from '../ui/FileIcon.svelte';
	import ClientFrame from './ClientFrame.svelte';
	import DownloadForm from './DownloadForm.svelte';

	type Props = {
		address: string;
		file: SharedFile;
		/** The limit ran out while the page was open; what is already on the screen may stay. */
		usedUp: boolean;
		/** Its number inside a shared folder. */
		id?: string;
		back?: { name: string; href: string };
		/** Asks for the preview again. */
		renew: () => Promise<SharedPreview | null>;
		onstart: () => void;
	};
	let { address, file, usedUp, id, back, renew, onstart }: Props = $props();

	const downloadable = $derived(!file.limitReached && !usedUp);

	/** The page came with the first address. */
	let fresh = true;

	async function load() {
		if (!fresh) return renew();
		fresh = false;
		return file.preview;
	}
</script>

<ClientFrame title={file.name} {back}>
	{#snippet about()}
		<p class="pt-1 pb-[18px] text-muted tabular-nums desk:pt-2 desk:pb-[26px] desk:text-base">{formatSize(file.sizeBytes)}</p>
		{#if !downloadable}
			<p class="pb-5 text-base leading-normal">Limit pobrań został wyczerpany.</p>
		{:else}
			<!-- Over the end of the file on the phone. -->
			<div
				class="fixed inset-x-3 bottom-[max(22px,env(safe-area-inset-bottom))] z-20 rounded-3xl bg-glass p-1.5 shadow-pop ring-1 ring-edge backdrop-blur-[14px] backdrop-saturate-[1.8] desk:static desk:bg-transparent desk:p-0 desk:shadow-none desk:ring-0 desk:backdrop-blur-none"
			>
				<DownloadForm {address} file={id} {onstart}>
					<Button type="submit" variant="accent" size="large" class="gap-2.5 rounded-[18px] text-base desk:h-[50px]">
						<DownloadSimple size={19} weight="bold" aria-hidden="true" />
						Pobierz
					</Button>
				</DownloadForm>
			</div>
		{/if}
	{/snippet}
	<div class={['content flex grow flex-col px-5 desk:justify-center desk:px-10 desk:py-11', downloadable ? 'pb-28' : 'pb-8']}>
		{#if file.limitReached}
			<div class="grid h-60 place-items-center"><FileIcon name={file.name} folder={false} size={64} /></div>
		{:else}
			<div class={mediaKindForFilename(file.name) === 'TEXT' ? 'rounded-2xl bg-fill' : undefined}>
				<PreviewContent name={file.name} {load} />
			</div>
		{/if}
	</div>
</ClientFrame>

<style>
	.content {
		--preview-height: calc(100dvh - 280px);
		--pdf-margin: 0px;
	}
	@media (min-width: 900px) {
		.content {
			--preview-height: calc(100dvh - 88px);
		}
	}
</style>
