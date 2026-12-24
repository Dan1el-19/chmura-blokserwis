<script lang="ts">
	import { createInfiniteQuery, createQuery } from '@tanstack/svelte-query';
	import { CaretDown, CaretRight } from 'phosphor-svelte';
	import { page } from '$app/state';
	import { EntryKind } from '#lib/gen/unisourcecfl/catalog/v1/catalog_pb.js';
	import { getAccount } from '../auth/session.svelte.js';
	import { getChanges } from '../data/changes.svelte.js';
	import { entriesOptions, spaceIdOf, spacesOptions } from '../data/catalog.js';
	import { getDrag } from '../files/drag.svelte.js';
	import { currentView, viewHref } from '../paths.js';
	import FileIcon from '../ui/FileIcon.svelte';
	import Logo from '../ui/Logo.svelte';
	import { fade } from '../ui/motion.js';
	import AdminLink from './AdminLink.svelte';
	import NavLinks from './NavLinks.svelte';
	import SettingsLink from './SettingsLink.svelte';
	import SignOut from './SignOut.svelte';
	import TransferCard from './TransferCard.svelte';

	const STORAGE_KEY = 'chmura:foldery';
	const account = getAccount();
	const changes = getChanges();
	const drag = getDrag();

	const view = $derived(currentView(page.url.pathname));
	const folderId = $derived(page.url.searchParams.get('folder'));
	let open = $state(localStorage.getItem(STORAGE_KEY) !== 'zwinięte');

	const spaces = createQuery(() => spacesOptions(account));
	const spaceId = $derived(spaceIdOf(spaces.data, view));
	const entries = createInfiniteQuery(() => ({
		...entriesOptions(account, { spaceId: spaceId ?? '', folderId: '', sortBy: 'NAME', direction: 'ASC' }),
		enabled: spaceId !== undefined
	}));
	// Folders come first in every listing, so the first page is enough here.
	const folders = $derived(changes.apply(entries.data ?? []).filter((entry) => entry.kind === EntryKind.FOLDER));

	function toggle() {
		open = !open;
		localStorage.setItem(STORAGE_KEY, open ? 'rozwinięte' : 'zwinięte');
	}
</script>

<aside
	class="sticky top-0 flex h-dvh w-[264px] shrink-0 flex-col overflow-y-auto border-r border-line bg-panel px-3 pt-4 pb-3 text-[0.90625rem]"
>
	<div class="mb-[18px] flex h-10 shrink-0 items-center px-3"><Logo /></div>
	<NavLinks />
	{#if folders.length}
		<button
			type="button"
			aria-expanded={open}
			onclick={toggle}
			class="nav-item mt-[22px] justify-between text-[0.84375rem] font-semibold text-ink"
		>
			Foldery
			{#if open}
				<CaretDown size={12} weight="bold" class="text-muted" aria-hidden="true" />
			{:else}
				<CaretRight size={12} weight="bold" class="text-muted" aria-hidden="true" />
			{/if}
		</button>
		{#if open}
			<nav transition:fade aria-label="Foldery" class="flex flex-col gap-0.5">
				{#each folders as folder (folder.id)}
					{const current = $derived(folder.id === folderId)}
					<a
						href={viewHref(view, folder.id)}
						title={folder.name}
						aria-current={current ? 'page' : undefined}
						class={['nav-item pl-3.5', current && 'bg-fill text-ink', 'data-over:bg-selection']}
						{@attach drag.onto({
							target: { spaceId: folder.spaceId, folderId: folder.id, label: folder.name },
							path: [folder]
						})}
					>
						<FileIcon name={folder.name} folder size={20} />
						<span class="truncate">{folder.name}</span>
					</a>
				{/each}
			</nav>
		{/if}
	{/if}
	<div class="mt-auto pt-4"><TransferCard /><AdminLink /><SettingsLink /><SignOut /></div>
</aside>
