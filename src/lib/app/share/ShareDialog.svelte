<script lang="ts">
	import { Code, ConnectError } from '@connectrpc/connect';
	import { createQuery } from '@tanstack/svelte-query';
	import { CaretDown, CaretUp, DotsThree } from 'phosphor-svelte';
	import { EntryKind, type Entry, type ShareLink } from '#lib/gen/unisourcecfl/catalog/v1/catalog_pb.js';
	import { storageErrorMessage } from '#lib/storage-error.js';
	import { getAccount } from '../auth/session.svelte.js';
	import { getShareActions } from '../data/share-actions.js';
	import { downloadsText, limitsText, sharesOptions, stateText } from '../data/shares.js';
	import Button from '../ui/Button.svelte';
	import Dialog from '../ui/Dialog.svelte';
	import Menu from '../ui/Menu.svelte';
	import { getToasts } from '../ui/toast.svelte.js';
	import { downloadUrl, pageUrl } from './address.js';
	import { copyText } from './clipboard.js';
	import { readDraft, type Draft, type LinkChanges } from './draft.js';
	import ShareOptions from './ShareOptions.svelte';

	let { entry, onclose }: { entry: Entry; onclose: () => void } = $props();

	const formId = $props.id();
	const actions = getShareActions();
	const toasts = getToasts();
	const account = getAccount();
	const shares = createQuery(() => sharesOptions(account, entry.spaceId));

	/** The newest link stands for the entry; older ones come from the previous version of the app. */
	const links = $derived(shares.data?.get(entry.id) ?? []);
	/** A link the server refuses to change; a new one takes its place. */
	let dead = $state<string>();
	let replacing = $state(false);
	const link = $derived(replacing ? undefined : links.at(0));

	let draft = $state.raw<Draft>({});
	let open = $state(false);
	let confirming = $state.raw<ShareLink[]>();
	let busy = $state(false);
	let error = $state('');

	const read = $derived(readDraft(draft, link, new Date()));
	const dirty = $derived(Object.keys(read.changes).length + Object.keys(read.problems).length > 0);
	const broken = $derived(link && stateText(link, new Date()));

	function message(cause: unknown): string {
		if (cause instanceof ConnectError && cause.code === Code.AlreadyExists) return 'Ten adres jest zajęty. Wpisz inny.';
		if (cause instanceof ConnectError && cause.code === Code.NotFound) return 'Tego linku już nie ma.';
		return storageErrorMessage(cause);
	}

	async function run(work: () => Promise<void>): Promise<void> {
		if (busy) return;
		busy = true;
		error = '';
		try {
			await work();
		} catch (cause) {
			error = message(cause);
		} finally {
			busy = false;
		}
	}

	async function copy(text: string, done: string) {
		if (await copyText(text)) toasts.show(done);
		else error = 'Przeglądarka nie pozwoliła skopiować. Zaznacz adres i skopiuj go ręcznie.';
	}

	function make() {
		if (Object.keys(read.problems).length) {
			open = true;
			return;
		}
		const changes = read.changes;
		void run(async () => {
			const created = actions.create(entry, changes);
			const copied = copyText(created.then(({ address }) => pageUrl(address)));
			await created;
			replacing = false;
			dead = undefined;
			draft = {};
			open = false;
			toasts.show((await copied) ? 'Utworzono i skopiowano link' : 'Utworzono link');
		});
	}

	function save(current: ShareLink, changes: LinkChanges, done: string) {
		void run(async () => {
			try {
				await actions.update(entry.spaceId, current, changes);
			} catch (cause) {
				if (!(cause instanceof ConnectError && cause.code === Code.Aborted)) throw cause;
				// Either someone changed the link, or it ended for good and refuses every change.
				const fresh = await actions.reload(entry.spaceId, current);
				if (fresh?.revision === current.revision) dead = current.id;
				else {
					draft = {};
					error = fresh ? 'Ktoś zmienił ten link w międzyczasie. Sprawdź ustawienia i zapisz jeszcze raz.' : 'Tego linku już nie ma.';
				}
				return;
			}
			if (changes.paused === undefined) {
				draft = {};
				open = false;
			}
			toasts.show(done);
		});
	}

	function submit(event: SubmitEvent) {
		event.preventDefault();
		if (link && dirty && !Object.keys(read.problems).length) save(link, read.changes, 'Zapisano');
	}

	function remove(chosen: ShareLink[]) {
		void run(async () => {
			const all = chosen.length === links.length;
			await actions.remove(entry.spaceId, chosen);
			toasts.show(chosen.length === 1 ? 'Usunięto link' : `Usunięto linki: ${chosen.length}`);
			confirming = undefined;
			draft = {};
			if (all) onclose();
		});
	}

	const items = $derived(
		link && [
			...(entry.kind === EntryKind.FILE
				? [{ id: 'download', label: 'Kopiuj adres pobierania', run: () => void copy(downloadUrl(link.address), 'Skopiowano adres pobierania') }]
				: []),
			link.paused
				? { id: 'on', label: 'Włącz link', run: () => save(link, { paused: false }, 'Włączono link') }
				: { id: 'off', label: 'Wyłącz link', run: () => save(link, { paused: true }, 'Wyłączono link') },
			...(links.length > 1
				? [{ id: 'older', label: 'Usuń starsze linki', danger: true, run: () => (confirming = links.slice(1)) }]
				: []),
			{ id: 'remove', label: 'Usuń link', danger: true, run: () => (confirming = [link]) }
		]
	);

	const focus = (element: HTMLElement) => element.focus();
</script>

<Dialog bind:open={() => true, (open) => open || onclose()} title="Udostępnij" subtitle={entry.name}>
	{#snippet tools()}
		{#if items && !confirming}
			<Menu label="Więcej działań" {items} class="size-11 justify-center rounded-[14px] hover:bg-fill">
				{#snippet trigger()}<DotsThree size={22} weight="bold" aria-hidden="true" />{/snippet}
			</Menu>
		{/if}
	{/snippet}
	{#if confirming}
		{const older = $derived(confirming !== undefined && confirming[0].id !== link?.id)}
		<div role="group" aria-label="Potwierdzenie usunięcia">
			<p class="mb-[18px]">
				{older ? 'Usunąć starsze linki? Osoby, które je mają, stracą dostęp.' : 'Usunąć link? Osoby, które go mają, stracą dostęp.'}
			</p>
			<div class="flex justify-end gap-2">
				<Button variant="outline" class="grow desk:grow-0" disabled={busy} onclick={() => (confirming = undefined)} {@attach focus}>Anuluj</Button>
				<Button variant="danger" class="grow desk:grow-0" disabled={busy} onclick={() => confirming && remove(confirming)}>
					{older ? 'Usuń starsze linki' : 'Usuń link'}
				</Button>
			</div>
		</div>
	{:else if shares.isPending}
		<p role="status" class="text-muted">Sprawdzam, czy jest już link…</p>
	{:else if shares.data === undefined}
		<div role="alert" class="flex flex-col items-start gap-3">
			<p class="text-danger">{storageErrorMessage(shares.error)}</p>
			<Button disabled={shares.isFetching} onclick={() => shares.refetch()}>Spróbuj ponownie</Button>
		</div>
	{:else}
		{#if link}
			<div class="flex h-14 items-center rounded-[17px] bg-fill pr-[5px] pl-4">
				<span class="min-w-0 grow truncate text-base select-all" title={pageUrl(link.address)}>/s/{link.address}</span>
				<Button
					variant="accent"
					class="h-[46px]! shrink-0 rounded-[13px] px-[22px]"
					onclick={() => void copy(pageUrl(link.address), 'Skopiowano link')}
					{@attach focus}
				>
					Kopiuj
				</Button>
			</div>
		{:else}
			<Button variant="accent" size="large" disabled={busy} onclick={make} {@attach focus}>Utwórz i skopiuj link</Button>
		{/if}
		{#if link && dead === link.id}
			<div role="alert" class="flex flex-wrap items-center justify-between gap-3">
				<p>Tego linku nie da się już zmienić.</p>
				<Button
					onclick={() => {
						replacing = true;
						draft = {};
					}}
				>
					Utwórz nowy link
				</Button>
			</div>
		{:else}
			<form id={formId} onsubmit={submit} class="-mt-2.5 -mb-2.5">
				<button
					type="button"
					aria-expanded={open}
					onclick={() => (open = !open)}
					class="flex min-h-11 w-full cursor-pointer items-center gap-2 text-left text-sm"
				>
					<span class="min-w-0 grow text-muted">
						{#if broken}<span class="font-semibold text-ink">{broken},</span>{/if}
						{link ? `${downloadsText(link)}, ` : ''}{limitsText(link)}
					</span>
					<span class="font-medium">Opcje</span>
					{#if open}
						<CaretUp size={12} weight="bold" aria-hidden="true" />
					{:else}
						<CaretDown size={12} weight="bold" aria-hidden="true" />
					{/if}
				</button>
				{#if open}
					<div class="pt-2 pb-2.5"><ShareOptions bind:draft {link} problems={read.problems} /></div>
				{/if}
				{#if link && open && dirty}
					<div class="flex justify-end pt-1.5 pb-2.5">
						<Button type="submit" variant="solid" disabled={busy || Object.keys(read.problems).length > 0}>Zapisz</Button>
					</div>
				{/if}
			</form>
		{/if}
		{#if error}<p role="alert" class="text-sm text-danger">{error}</p>{/if}
	{/if}
</Dialog>
