<script lang="ts">
	import { Code, ConnectError } from '@connectrpc/connect';
	import { createInfiniteQuery, createQuery } from '@tanstack/svelte-query';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { storageErrorMessage } from '#lib/storage-error.js';
	import { getAccount } from '../auth/session.svelte.js';
	import {
		entriesOptions,
		searchOptions,
		FolderNotFoundError,
		pathOptions,
		spaceIdOf,
		spacesOptions
	} from '../data/catalog.js';
	import { sharesOptions } from '../data/shares.js';
	import { getChanges } from '../data/changes.svelte.js';
	import { getPageTitle } from '../shell/title.svelte.js';
	import { desk } from '../ui/desk.js';
	import { loadAhead } from '../ui/load-ahead.js';
	import { viewHref, VIEWS, type View } from '../paths.js';
	import Button from '../ui/Button.svelte';
	import { EntryKind, type Entry } from '#lib/gen/unisourcecfl/catalog/v1/catalog_pb.js';
	import { download, downloadMessage } from '../data/download.js';
	import { getToasts } from '../ui/toast.svelte.js';
	import { createAttachmentKey } from 'svelte/attachments';
	import ShareDialog from '../share/ShareDialog.svelte';
	import AddMenu from './AddMenu.svelte';
	import DetailsDialog from './DetailsDialog.svelte';
	import { getDrag, hasFiles, type DropPlace } from './drag.svelte.js';
	import FileList from './FileList.svelte';
	import MoveDialog from './MoveDialog.svelte';
	import NameDialog from './NameDialog.svelte';
	import PreviewDialog from './PreviewDialog.svelte';
	import SearchField from './SearchField.svelte';
	import { Selection } from './selection.svelte.js';
	import SelectionBar from './SelectionBar.svelte';
	import SortMenu from './SortMenu.svelte';
	import { SortChoice } from './sort.svelte.js';

	let { view }: { view: View } = $props();

	const account = getAccount();
	const changes = getChanges();
	const toasts = getToasts();
	const drag = getDrag();
	const root = $derived(VIEWS.find((item) => item.view === view)!.label);
	const folderId = $derived(page.url.searchParams.get('folder') ?? '');
	const text = $derived(page.url.searchParams.get('szukaj')?.trim() ?? '');

	const spaces = createQuery(() => spacesOptions(account));
	const spaceId = $derived(spaceIdOf(spaces.data, view));
	const path = createQuery(() => ({
		...pathOptions(account, spaceId ?? '', folderId),
		enabled: spaceId !== undefined
	}));
	const sort = $derived(new SortChoice(account.userId, spaceId ?? ''));
	const query = $derived({
		spaceId: spaceId ?? '',
		folderId,
		sortBy: sort.value.by,
		direction: sort.value.direction,
		fileType: sort.value.fileType
	});
	const listing = createInfiniteQuery(() => ({
		...entriesOptions(account, query),
		enabled: spaceId !== undefined && !text
	}));
	const search = createInfiniteQuery(() => ({
		...searchOptions(account, { ...query, text }),
		enabled: spaceId !== undefined && text !== ''
	}));
	/** What the list shows: the search while there is a text, the folder otherwise. */
	const entries = $derived(text ? search : listing);
	const loaded = $derived(text ? search.data?.map((hit) => hit.entry) : listing.data);
	const rows = $derived(loaded && changes.apply(loaded));
	/** The files work also without the links. */
	const shares = createQuery(() => ({ ...sharesOptions(account, spaceId ?? ''), enabled: spaceId !== undefined }));
	/** Folders from the top down to the one that holds the entry. */
	const pathsOfHits = $derived(new Map(search.data?.map((hit) => [hit.entry.id, hit.path])));
	const pathOf = (entry: Entry) => (text ? pathsOfHits.get(entry.id) : path.data) ?? [];

	// Every folder and every search starts with nothing selected.
	const selection = $derived.by(() => {
		void [view, folderId, text];
		return new Selection(() => rows ?? []);
	});
	/** A folder takes its content along, so entries found inside a selected folder are left out. */
	const chosen = $derived(
		selection.entries.filter((entry) => !pathOf(entry).some((parent) => selection.has(parent.id)))
	);

	let dialog = $state.raw<{ kind: 'rename' | 'details' | 'share'; entry: Entry } | { kind: 'move'; entries: Entry[] } | null>(null);
	const closeDialog = () => (dialog = null);

	/** The last folder of the path as a target for dropped files; an empty path means the whole space. */
	function placeFor(path: Entry[]): DropPlace | undefined {
		const folder = path.at(-1);
		return spaceId === undefined
			? undefined
			: { target: { spaceId, folderId: folder?.id ?? '', label: folder?.name ?? root }, path };
	}

	const missing = $derived(
		path.error instanceof FolderNotFoundError ||
			(folderId !== '' && entries.error instanceof ConnectError && entries.error.code === Code.NotFound)
	);

	/** The open folder, unless it does not exist or is still loading. */
	const here = $derived(missing || (folderId && !path.data) ? undefined : placeFor(path.data ?? []));

	let filesOver = $state(false);
	/** Files dropped outside a folder go to the open one; the browser would open them instead. */
	function ondragover(event: DragEvent) {
		if (!hasFiles(event)) return;
		filesOver = !event.defaultPrevented;
		if (event.defaultPrevented) return;
		event.preventDefault();
		event.dataTransfer!.dropEffect = here ? 'copy' : 'none';
	}

	function ondragleave(event: DragEvent) {
		if (event.relatedTarget === null) filesOver = false;
	}

	function ondrop(event: DragEvent) {
		filesOver = false;
		if (!hasFiles(event) || event.defaultPrevented) return;
		event.preventDefault();
		if (here) drag.dropFiles(event, here.target);
	}

	const drop = createAttachmentKey();
	const dragOf = (entry: Entry) => ({
		draggable: desk.current,
		ondragstart: (event: DragEvent) => drag.start(event, selection.has(entry.id) ? chosen : [entry]),
		ondragend: () => drag.end(),
		...(entry.kind === EntryKind.FOLDER && { [drop]: drag.onto(placeFor([...pathOf(entry), entry])) })
	});

	const folder = $derived(path.data?.at(-1));
	const parents = $derived([
		{ name: root, href: viewHref(view), place: placeFor([]) },
		...(path.data ?? []).slice(0, -1).map((entry, index, folders) => ({
			name: entry.name,
			href: viewHref(view, entry.id),
			place: placeFor(folders.slice(0, index + 1))
		}))
	]);

	getPageTitle().show(() =>
		missing ? undefined : folderId ? { name: folder?.name, parent: parents.at(-1) } : { name: root }
	);
	/** Without these answers there is nothing to show; a later failure keeps the loaded list. */
	const blocked = $derived(
		[spaces, path, entries].filter((query) => query.isError && query.data === undefined)
	);

	const files = $derived(rows?.filter((entry) => entry.kind === EntryKind.FILE) ?? []);
	const previewed = $derived(files.find((file) => file.id === page.state.podglad));
	let closing = false;

	/** The preview has its own history entry, so Back closes it. */
	function openPreview(id: string) {
		closing = false;
		const replace = page.state.podglad !== undefined;
		void goto(page.url.href, { shallow: true, reset: false, replace, state: { podglad: id } });
	}

	function closePreview() {
		if (closing || page.state.podglad === undefined) return;
		closing = true;
		history.back();
	}

	const actionsOf = (file: Entry) => [
		{ id: 'rename', label: 'Zmień nazwę', run: () => (dialog = { kind: 'rename', entry: file }) },
		{ id: 'move', label: 'Przenieś', run: () => (dialog = { kind: 'move', entries: [file] }) },
		{ id: 'details', label: 'Szczegóły', run: () => (dialog = { kind: 'details', entry: file }) },
		{
			id: 'trash',
			label: 'Do kosza',
			danger: true,
			run: () => {
				closePreview();
				void changes.trash([file]);
			}
		}
	];

	async function save(entries: Entry[]): Promise<boolean> {
		const result = await download(entries);
		toasts.show(downloadMessage(result));
		return !result.failed.length;
	}

	async function downloadChosen() {
		const target = selection;
		if (await save(target.entries)) target.clear();
	}

	function retry() {
		for (const query of blocked) void query.refetch();
	}

	function loadNext() {
		if (!entries.isFetching) void entries.fetchNextPage();
	}

	function retryRest() {
		void (entries.isFetchNextPageError ? entries.fetchNextPage() : entries.refetch());
	}
</script>

<svelte:head>
	<title>{folder?.name ?? root} | Chmura Blokserwis</title>
</svelte:head>

{#snippet failure(error: unknown, again: () => void, busy: boolean)}
	<div role="alert" class="flex flex-col items-start gap-3 py-8 desk:px-2.5">
		<p class="wrap-anywhere text-danger">{storageErrorMessage(error)}</p>
		<Button disabled={busy} onclick={again}>Spróbuj ponownie</Button>
	</div>
{/snippet}

<svelte:document {ondragover} {ondragleave} {ondrop} />

<div class="sticky top-0 z-20 -mx-[18px] hidden h-[72px] items-center gap-4 bg-canvas px-7 desk:flex">
	<SearchField />
	{#if desk.current && here}<div class="ml-auto"><AddMenu target={here.target} /></div>{/if}
</div>

{#if missing}
	<div class="py-9 desk:px-2.5">
		<h1 class="text-[1.4375rem] leading-[1.2] font-semibold tracking-[-0.01em]">Nie znaleziono tego folderu.</h1>
		<p class="mt-2.5 text-muted">
			Mógł zostać usunięty albo przeniesiony. Przejdź do:
			<a href={viewHref(view)} class="inline-flex min-h-11 items-center font-medium text-ink underline">{root}</a>
		</p>
	</div>
{:else}
	<!-- On the phone the header shows the title. -->
	<div class="hidden items-center px-2.5 pt-3 pb-5 text-[1.5625rem] leading-[1.2] tracking-[-0.01em] desk:flex">
		<div class="flex min-w-0 flex-wrap gap-x-2.5">
			{#if folderId}
				<nav aria-label="Ścieżka" class="flex max-w-full flex-wrap gap-x-2.5 text-muted">
					{#each parents as item (item.href)}
						<a href={item.href} class="-mx-1 max-w-full truncate rounded-lg px-1 hover:text-ink data-over:bg-selection" {@attach drag.onto(item.place)}>{item.name}</a>
						<span aria-hidden="true">/</span>
					{/each}
				</nav>
			{/if}
			<h1 class="min-h-[1.2em] font-semibold wrap-anywhere">{folderId ? folder?.name : root}</h1>
		</div>
		{#if spaceId !== undefined}<div class="-my-2.5 ml-auto pl-2"><SortMenu {sort} /></div>{/if}
	</div>
	{#if spaceId !== undefined}
		<!-- Shares the line with the first heading of the list. -->
		<div class={['relative z-10 -mr-3 ml-auto w-fit pt-2.5 desk:hidden', rows?.length && '-mb-11']}><SortMenu {sort} /></div>
	{/if}

	{#if blocked.length}
		{@render failure(blocked[0].error, retry, blocked.some((query) => query.isFetching))}
	{:else if spaces.data && spaceId === undefined}
		<p class="py-8 text-muted desk:px-2.5">To konto nie ma dostępu do tych plików.</p>
	{:else if !rows}
		<p role="status" class="py-8 text-muted desk:px-2.5">{text ? 'Szukam…' : 'Wczytuję pliki…'}</p>
	{:else}
		{#if rows.length}
			<FileList
				entries={rows}
				{sort}
				hrefFor={(entry) => viewHref(view, entry.id)}
				{selection}
				placeOf={text ? (entry) => pathOf(entry).at(-1)?.name ?? root : undefined}
				{dragOf}
				linkOf={(entry) => shares.data?.get(entry.id)?.[0]}
				onshare={(entry) => (dialog = { kind: 'share', entry })}
				onopen={(file) => openPreview(file.id)}
			/>
		{:else if !entries.hasNextPage}
			<p class="py-8 text-muted desk:px-2.5">
				{#if text}
					Nie ma tu takiego pliku. Wpisz krótszy fragment nazwy.
				{:else if query.fileType !== 'ALL'}
					Nie ma tu plików tego rodzaju.
				{:else}
					{folderId ? 'Ten folder jest pusty.' : 'Nie ma tu jeszcze plików.'}
				{/if}
			</p>
		{/if}
		{#if entries.isError}
			{@render failure(entries.error, retryRest, entries.isFetching)}
		{:else if entries.hasNextPage}
			<div class="flex justify-center py-6" {@attach loadAhead(rows.length, loadNext)}>
				<Button disabled={entries.isFetchingNextPage} onclick={() => entries.fetchNextPage()}>
					{entries.isFetchingNextPage ? 'Wczytuję' : 'Pokaż więcej'}
				</Button>
			</div>
		{/if}
	{/if}
{/if}

{#if !desk.current && here && !selection.count}
	<div class="fixed right-5 bottom-[calc(26px+env(safe-area-inset-bottom))] z-20"><AddMenu target={here.target} /></div>
{/if}
{#if filesOver && here}
	<div
		class="pointer-events-none fixed inset-2 z-30 grid place-items-center rounded-3xl ring-2 ring-focus desk:left-[272px]"
	>
		<p class="rounded-2xl bg-pop px-5 py-3 font-semibold shadow-pop">Upuść, aby przesłać do: {here.target.label}</p>
	</div>
{/if}
<SelectionBar
	{selection}
	ondownload={downloadChosen}
	onshare={(entry) => (dialog = { kind: 'share', entry })}
	onrename={(entry) => (dialog = { kind: 'rename', entry })}
	onmove={() => (dialog = { kind: 'move', entries: chosen })}
	ondetails={(entry) => (dialog = { kind: 'details', entry })}
	ontrash={() => void changes.trash(chosen)}
/>

{#if previewed}
	<PreviewDialog
		{files}
		id={previewed.id}
		actions={actionsOf}
		ondownload={(file) => void save([file])}
		onshare={(file) => (dialog = { kind: 'share', entry: file })}
		onmove={openPreview}
		onclose={closePreview}
	/>
{/if}

{#if dialog?.kind === 'rename'}
	{const entry = $derived(dialog.entry)}
	<NameDialog
		title="Zmień nazwę"
		action="Zapisz"
		name={entry.name}
		file={entry.kind === EntryKind.FILE}
		run={(name) => {
			void changes.rename(entry, name);
			selection.clear();
		}}
		onclose={closeDialog}
	/>
{:else if dialog?.kind === 'move'}
	{const moved = $derived(dialog.entries)}
	<MoveDialog
		entries={moved}
		{view}
		path={path.data ?? []}
		onmove={(target) => {
			closePreview();
			void changes.move(moved, target);
		}}
		onclose={closeDialog}
	/>
{:else if dialog?.kind === 'share'}
	<ShareDialog entry={dialog.entry} onclose={closeDialog} />
{:else if dialog?.kind === 'details'}
	<DetailsDialog
		entry={dialog.entry}
		place={[root, ...pathOf(dialog.entry).map((folder) => folder.name)].join(' / ')}
		onclose={closeDialog}
	/>
{/if}
