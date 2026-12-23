<script lang="ts">
	import { Dialog } from 'bits-ui';
	import { CaretLeft, CaretRight, DotsThree, DownloadSimple, X } from 'phosphor-svelte';
	import { onMount, type ComponentProps } from 'svelte';
	import type { Entry } from '#lib/gen/unisourcecfl/catalog/v1/catalog_pb.js';
	import Button from '../ui/Button.svelte';
	import { desk } from '../ui/desk.js';
	import { getLeaving } from '../ui/leaving.js';
	import Menu from '../ui/Menu.svelte';
	import { fade, sheet } from '../ui/motion.js';
	import { formatDay, formatSize } from './format.js';
	import { loadPreview } from './preview.js';
	import PreviewContent from './PreviewContent.svelte';

	type Props = {
		/** Files in the order of the list. */
		files: Entry[];
		id: string;
		actions: (file: Entry) => ComponentProps<typeof Menu>['items'];
		ondownload: (file: Entry) => void;
		onshare: (file: Entry) => void;
		onmove: (id: string) => void;
		onclose: () => void;
	};
	let { files, id, actions, ondownload, onshare, onmove, onclose }: Props = $props();

	const leaving = getLeaving();
	onMount(() => leaving?.came());

	let content = $state<HTMLElement | null>(null);
	const index = $derived(files.findIndex((file) => file.id === id));
	const file = $derived(files[index]);

	function step(by: number) {
		const next = files[index + by];
		if (next) onmove(next.id);
	}

	function onkeydown(event: KeyboardEvent) {
		// The player moves through the film with the same keys.
		if (event.defaultPrevented || event.target instanceof HTMLMediaElement) return;
		if (event.key === 'ArrowLeft') step(-1);
		else if (event.key === 'ArrowRight') step(1);
	}
</script>

{#snippet arrow(by: -1 | 1)}
	<button
		type="button"
		aria-label={by < 0 ? 'Poprzedni plik' : 'Następny plik'}
		disabled={!files[index + by]}
		onclick={() => step(by)}
		class="grid size-11 shrink-0 cursor-pointer place-items-center rounded-full hover:bg-fill disabled:invisible desk:size-[46px]"
	>
		{#if by < 0}
			<CaretLeft size={20} weight="bold" aria-hidden="true" />
		{:else}
			<CaretRight size={20} weight="bold" aria-hidden="true" />
		{/if}
	</button>
{/snippet}

<Dialog.Root bind:open={() => leaving?.open !== false, (open) => open || onclose()}>
	<Dialog.Portal>
		<Dialog.Overlay forceMount class="fixed inset-0 z-50 bg-veil backdrop-blur-[7px] desk:backdrop-blur-[9px]">
			{#snippet child({ props, open })}
				{#if open}<div {...props} transition:fade|global></div>{/if}
			{/snippet}
		</Dialog.Overlay>
		<Dialog.Content
			forceMount
			bind:ref={content}
			aria-describedby={undefined}
			onOpenAutoFocus={(event) => {
				event.preventDefault();
				content?.focus();
			}}
			{onkeydown}
			class="pointer-events-none fixed inset-x-2 bottom-[max(8px,env(safe-area-inset-bottom))] z-50 text-ink outline-none desk:inset-0 desk:flex desk:items-center desk:justify-center desk:gap-3.5 desk:px-4 desk:py-6 [&>*]:pointer-events-auto"
		>
			{#snippet child({ props, open })}
				{#if open}
					<div {...props} transition:sheet|global onoutroend={() => leaving?.left()}>
						{#if desk.current}{@render arrow(-1)}{/if}
						<div
							class="min-w-0 rounded-t-[36px] rounded-b-edge glass px-2.5 pb-2.5 desk:shrink desk:grow-0 desk:basis-[min(860px,calc((100dvh-200px)*1.7))] desk:rounded-[26px] desk:p-3"
						>
							{#if !desk.current}
								<Dialog.Close aria-label="Zamknij podgląd" class="grid h-7 w-full cursor-pointer place-items-center">
									<span class="h-1 w-[38px] rounded-full bg-muted"></span>
								</Dialog.Close>
							{/if}
							<div class="flex items-center pb-2.5 pl-2 desk:pl-2.5">
								<div class="min-w-0 grow">
									<Dialog.Title class="truncate text-lg font-semibold tracking-[-0.015em] desk:text-[1.0625rem]" title={file.name}>
										{file.name}
									</Dialog.Title>
									<div class="text-[0.8125rem] text-muted">
										{[formatSize(file.sizeBytes), formatDay(file.modifiedAt, new Date())].filter(Boolean).join(', ')}
									</div>
								</div>
								<Menu
									label="Więcej działań"
									items={actions(file)}
									class="size-11 shrink-0 justify-center rounded-[14px] hover:bg-fill desk:size-[42px] desk:rounded-xl"
								>
									{#snippet trigger()}<DotsThree size={22} weight="bold" aria-hidden="true" />{/snippet}
								</Menu>
								{#if desk.current}
									<Dialog.Close
										aria-label="Zamknij podgląd"
										class="grid size-[42px] shrink-0 cursor-pointer place-items-center rounded-xl hover:bg-fill"
									>
										<X size={18} weight="bold" aria-hidden="true" />
									</Dialog.Close>
								{/if}
							</div>
							<div class="content overflow-auto rounded-3xl bg-fill desk:rounded-2xl">
								{#key file.id}<PreviewContent name={file.name} load={(signal) => loadPreview(file, signal)} />{/key}
							</div>
							<div class="flex items-center gap-1 pt-2.5 desk:justify-end desk:pt-3">
								{#if !desk.current}
									{@render arrow(-1)}
									{@render arrow(1)}
								{/if}
								<Button class="ml-auto desk:mr-1 desk:h-[42px]" aria-label="Pobierz" onclick={() => ondownload(file)}>
									{#if desk.current}Pobierz{:else}<DownloadSimple size={20} weight="bold" aria-hidden="true" />{/if}
								</Button>
								<Button variant="accent" class="desk:h-[42px]" onclick={() => onshare(file)}>Udostępnij</Button>
							</div>
						</div>
						{#if desk.current}{@render arrow(1)}{/if}
					</div>
				{/if}
			{/snippet}
		</Dialog.Content>
	</Dialog.Portal>
</Dialog.Root>

<style>
	.content {
		--preview-height: min(520px, calc(100dvh - 220px));
		max-height: var(--preview-height);
	}
	@media (min-width: 900px) {
		.content {
			--preview-height: calc(100dvh - 200px);
		}
	}
</style>
