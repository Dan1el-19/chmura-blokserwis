<script lang="ts">
	import { DownloadSimple } from 'phosphor-svelte';
	import { refreshAll } from '$app/navigation';
	import type { SharedFolder, SharedItem } from '#lib/share.js';
	import { getFolder } from '../../../routes/s/[address]/share.remote.js';
	import { formatSize, splitName } from '../files/format.js';
	import Button from '../ui/Button.svelte';
	import FileIcon from '../ui/FileIcon.svelte';
	import { shareHref } from './address.js';
	import ClientFrame from './ClientFrame.svelte';
	import DownloadForm from './DownloadForm.svelte';
	import { inOrder } from './order.js';

	type Props = {
		address: string;
		/** The open folder; nothing for the shared one. */
		id?: string;
		folder: SharedFolder;
		/** The limit ran out while the page was open. */
		usedUp: boolean;
		back?: { name: string; href: string };
		onstart: () => void;
	};
	/** One folder; the page creates this anew for the next one. */
	let { address, id, folder, usedUp, back, onstart }: Props = $props();

	/** What came after the first part. */
	let more = $state.raw<{ items: SharedItem[]; next: string }>();
	let busy = $state(false);
	let failed = $state(false);

	const limitReached = $derived(folder.limitReached || usedUp);
	const items = $derived(inOrder([...folder.items, ...(more?.items ?? [])]));
	const next = $derived(more ? more.next : folder.next);

	async function loadMore() {
		busy = true;
		failed = false;
		try {
			const part = await getFolder({ address, folder: id, after: next });
			if (part.state === 'folder') more = { items: [...(more?.items ?? []), ...part.items], next: part.next };
			else if (part.state === 'unavailable') failed = true;
			// The link stopped working in the meantime, and the whole page has to say so.
			else await refreshAll();
		} catch {
			failed = true;
		} finally {
			busy = false;
		}
	}
</script>

<ClientFrame title={folder.path.at(-1)!.name} {back}>
	{#snippet about()}
		{#if limitReached}
			<p class="pt-1 pb-2 text-base leading-normal desk:pt-2.5">Limit pobrań został wyczerpany.</p>
		{:else if items.some((item) => item.kind === 'FILE')}
			<p class="hidden pt-2.5 text-base leading-normal text-muted desk:block">Kliknij plik, żeby go zobaczyć.</p>
		{/if}
	{/snippet}
	<div class="grow px-5 pt-2.5 pb-10 desk:px-12 desk:pt-[104px]">
		{#if items.length}
			<ul class="tabular-nums">
				{#each items as item (item.id)}
					{const isFolder = $derived(item.kind === 'FOLDER')}
					{const name = $derived(isFolder ? { stem: item.name, ext: '' } : splitName(item.name))}
					<li class="relative flex h-16 items-center gap-4 border-b border-line hover:bg-hover desk:h-14">
						<FileIcon name={item.name} folder={isFolder} size={27} />
						<!-- eslint-disable svelte/no-navigation-without-resolve -- made with resolve -->
						<a
							href={shareHref(address, isFolder ? { folder: item.id } : { folder: id, file: item.id })}
							title={item.name}
							aria-label={item.name}
							class="flex min-w-0 grow text-base font-medium after:absolute after:inset-0"
						>
							<span class="truncate">{name.stem}</span>{#if name.ext}<span class="shrink-0">{name.ext}</span>{/if}
						</a>
						<!-- eslint-enable svelte/no-navigation-without-resolve -->
						{#if !isFolder}
							<span class="shrink-0 text-sm text-muted">{formatSize(item.sizeBytes ?? undefined)}</span>
							{#if !limitReached}
								<DownloadForm {address} file={item.id} {onstart}>
									<button
										aria-label="Pobierz: {item.name}"
										class="relative z-10 grid size-11 cursor-pointer place-items-center -ml-3 rounded-[14px] text-muted hover:bg-fill desk:ml-1"
									>
										<DownloadSimple size={20} weight="bold" aria-hidden="true" />
									</button>
								</DownloadForm>
							{/if}
						{/if}
					</li>
				{/each}
			</ul>
		{:else}
			<p class="py-8 text-muted">Ten folder jest pusty.</p>
		{/if}
		{#if next}
			<div class="flex flex-col items-center gap-3 py-6">
				{#if failed}<p role="alert" class="text-danger">Nie udało się wczytać dalszej części.</p>{/if}
				<Button disabled={busy} onclick={loadMore}>{busy ? 'Wczytuję' : 'Pokaż więcej'}</Button>
			</div>
		{/if}
	</div>
</ClientFrame>
