<script lang="ts">
	import { Code, ConnectError } from '@connectrpc/connect';
	import { useQueryClient } from '@tanstack/svelte-query';
	import { Archive, DownloadSimple, PencilSimple } from 'phosphor-svelte';
	import { onDestroy, onMount, untrack } from 'svelte';
	import { beforeNavigate, goto } from '$app/navigation';
	import { page } from '$app/state';
	import { QuoteDraftSession } from '#lib/quotes/draft-session.svelte.js';
	import { isPending } from '#lib/quotes/ui.js';
	import { isStage, readWizardLocation, wizardHref, wizardLabels, wizardStep, type WizardStage } from '#lib/quotes/wizard-state.js';
	import { getAccount } from '../auth/session.svelte.js';
	import { keys } from '../data/keys.js';
	import { knownTitle } from '../data/quotes.js';
	import Button from '../ui/Button.svelte';
	import Disclosure from '../ui/Disclosure.svelte';
	import Failure from '../ui/Failure.svelte';
	import Skeleton from '../ui/Skeleton.svelte';
	import { getToasts } from '../ui/toast.svelte.js';
	import AssistantStep from './AssistantStep.svelte';
	import ColumnsForm from './ColumnsForm.svelte';
	import DetailsStep from './DetailsStep.svelte';
	import DocumentStep from './DocumentStep.svelte';
	import EditStep from './EditStep.svelte';
	import ImportStep from './ImportStep.svelte';
	import OrganizationChoice from './OrganizationChoice.svelte';
	import QuoteFrame, { type Action } from './QuoteFrame.svelte';
	import ReviewStep from './ReviewStep.svelte';

	type Props = {
		/** Never changes: each quote gets its own component. */
		id: string;
		/** The sheet the quote starts from. */
		sheet?: File;
	};
	let { id, sheet }: Props = $props();

	const account = getAccount();
	const client = useQueryClient();
	const toasts = getToasts();

	const address = $derived(page.shallow?.url ?? page.url);
	const named = $derived(isStage(address.searchParams.get('step')));
	const session = new QuoteDraftSession(
		untrack(() => id),
		async (stage, editing) => {
			await goto(wizardHref(address, stage, editing), { shallow: true, reset: false, replace: !named, state: {} });
			scrollTo(0, 0);
		}
	);
	const { assistant, document } = session;

	const quote = $derived(session.quote);
	const place = $derived(readWizardLocation(address, (void quote, session.savedStage)));
	/** What an archived quote was when it was put away. */
	const stage = $derived<WizardStage>(quote?.archived ? (quote.currentRevision ? 'summary' : 'preview') : place.stage);
	const editing = $derived(place.editing && !quote?.archived);
	/** The edition lies one step deeper than the document it changes. */
	const screen = $derived({ path: ['quotes', id], step: wizardStep(stage) + (editing ? 0.5 : 0) });
	const title = $derived(session.draft?.title.trim() || 'Wycena');
	const denied = $derived(session.failure instanceof ConnectError && session.failure.code === Code.PermissionDenied);
	const reading = $derived(isPending(session.imported?.status));

	$effect(() => {
		const { stage, editing } = place;
		if (!session.loaded || !session.quote) return;
		untrack(() => session.enter({ stage, editing }, !named));
	});

	onMount(async () => {
		await session.start();
		if (sheet && session.quote) void session.upload(sheet);
	});
	onDestroy(() => {
		session.dispose();
		void client.invalidateQueries({ queryKey: keys.allQuotes(account) });
	});

	beforeNavigate((navigation) => {
		if (!session.unsaved || navigation.to?.url.pathname === address.pathname) return;
		// Closing the tab: the browser asks by itself.
		if (navigation.willUnload || !confirm('Nie wszystkie zmiany są zapisane. Wyjść mimo to?')) navigation.cancel();
	});

	async function download(revision: bigint) {
		if (await document.download(revision)) toasts.show('Pobieranie PDF');
	}

	async function approve() {
		if (await session.approve()) toasts.show(`Zatwierdzono ${session.quote?.number}`);
	}

	async function archive(archived: boolean) {
		if (await session.setArchived(archived)) toasts.show(archived ? 'Przeniesiono do archiwum' : 'Przywrócono wycenę');
	}

	const status = $derived(
		{ clean: 'Zapisano', saving: 'Zapisywanie…', dirty: 'Niezapisane zmiany', error: 'Nie zapisano' }[session.saveState]
	);

	const actions = $derived.by((): Action[] => {
		if (!quote) return [];
		const disabled = session.blocked;
		const numbered: Action = {
			label: 'Pobierz numerowany PDF',
			short: 'Pobierz PDF',
			variant: 'solid',
			disabled: !document.ready,
			run: () => download(quote.currentRevision)
		};
		const putAway: Action = { label: 'Archiwizuj', icon: Archive, disabled, run: () => archive(true) };
		if (quote.archived) {
			const restore: Action = { label: 'Przywróć', disabled, run: () => archive(false) };
			return quote.currentRevision ? [restore, numbered] : [restore];
		}
		if (session.old) return quote.currentRevision ? [putAway, numbered] : [{ ...putAway, icon: undefined }];
		if (editing) {
			const back: Action = { label: 'Zapisz i wróć', variant: 'solid', disabled: session.busy || session.moving, run: () => session.finishEditing() };
			const again: Action = { label: 'Ponów zapis', disabled, run: () => session.save() };
			return session.saveState === 'error' && !session.conflict ? [again, back] : [back];
		}
		switch (stage) {
			case 'import':
				return [];
			case 'review':
				return [
					{ label: 'Edytuj pozycje', disabled, run: () => session.moveTo('review', true) },
					{
						label: 'Dalej: dane wyceny',
						short: 'Dalej',
						variant: 'solid',
						disabled: disabled || !session.lines.length,
						run: () => session.moveTo('details')
					}
				];
			case 'details':
				return [
					{ label: 'Kontynuuj bez AI', short: 'Bez AI', disabled, run: () => session.continueWith(false) },
					{ label: 'Przygotuj opis rozwiązania', variant: 'solid', disabled, run: () => session.continueWith(true) }
				];
			case 'agent': {
				const skip: Action = { label: 'Kontynuuj bez zmian', short: 'Bez zmian', disabled, run: () => session.moveTo('preview') };
				if (assistant.active) return [skip];
				if (assistant.proposal && !assistant.stale)
					return [skip, { label: 'Zastosuj propozycję', variant: 'solid', disabled, run: apply }];
				if (assistant.operation?.status === 'succeeded' && !assistant.proposal) return [{ ...skip, label: 'Dalej: podgląd', short: 'Dalej', variant: 'solid' }];
				return [
					skip,
					{
						label: assistant.operation ? 'Spróbuj ponownie' : 'Przygotuj opis',
						variant: 'solid',
						disabled,
						run: () => assistant.start()
					}
				];
			}
			case 'preview':
				return [
					{ label: 'Edytuj', icon: PencilSimple, disabled, run: () => session.moveTo('preview', true) },
					{ label: 'Pobierz PDF szkicu', icon: DownloadSimple, disabled: disabled || !document.current, run: () => download(0n) },
					{
						label: quote.currentRevision ? 'Zatwierdź nową wersję' : 'Zatwierdź wycenę',
						variant: 'accent',
						disabled: disabled || !document.current,
						run: approve
					}
				];
			case 'summary':
				return [putAway, { label: 'Edytuj', disabled, run: () => session.moveTo('preview', true) }, numbered];
		}
	});

	async function apply() {
		const { proposal } = assistant;
		await assistant.apply();
		if (proposal && !assistant.proposal) toasts.show('Zastosowano propozycję');
	}
</script>

{#if session.failure}
	<QuoteFrame title="Wycena" actions={[]} place={screen}>
		{#if denied}
			<OrganizationChoice retry={() => session.start()} />
		{:else}
			<Failure error={session.failure} busy={!session.loaded} retry={() => void session.start()} />
		{/if}
	</QuoteFrame>
{:else if !session.loaded || !quote}
	<QuoteFrame title={knownTitle(client, account, id) ?? 'Wycena'} actions={[]} place={screen} waiting>
		<Skeleton label="Wczytuję wycenę…" class="flex max-w-[940px] flex-col gap-5">
			<div class="h-10 rounded-xl bg-fill"></div>
			<div class="h-24 rounded-2xl bg-fill"></div>
			<div class="h-60 rounded-2xl bg-fill"></div>
		</Skeleton>
	</QuoteFrame>
{:else}
	<QuoteFrame
		{title}
		place={screen}
		step={session.old || quote.archived ? undefined : editing ? 'Edycja' : wizardLabels[stage]}
		stage={session.old || quote.archived || editing ? undefined : stage}
		furthest={session.furthest}
		{actions}
		status={editing ? status : undefined}
		error={session.error}
		onstep={(next) => void session.moveTo(next)}
	>
		{#if session.conflict}
			<div role="alert" class="mb-5 flex max-w-[940px] flex-wrap items-center gap-3 rounded-2xl bg-fill px-4 py-3">
				<p class="min-w-[220px] grow basis-0 leading-normal">Tę wycenę zmieniono w innym oknie. Możesz wczytać nowszą wersję, a tekst z pól zostanie poniżej do skopiowania.</p>
				<Button variant="solid" disabled={session.busy} onclick={() => void session.loadNewer()}>Wczytaj nowszą wersję</Button>
			</div>
		{/if}
		{#if session.recovered}
			<div class="mb-5 max-w-[940px] rounded-2xl bg-hover px-4 py-1.5 inset-ring inset-ring-line">
				<Disclosure label="Twoje niezapisane zmiany" open>
					<pre class="max-h-60 overflow-auto font-sans leading-normal whitespace-pre-wrap text-muted">{session.recovered}</pre>
					<Button class="mt-3" onclick={() => (session.recovered = '')}>Usuń tę kopię</Button>
				</Disclosure>
			</div>
		{/if}
		{#if session.notice}<p role="status" class="pb-4 text-muted">{session.notice}</p>{/if}

		{#if session.old || quote.archived}
			{#if session.old}
				<p class="max-w-[62ch] pb-5 leading-normal text-muted">Ta wycena powstała przed nowym kreatorem. Można ją przeczytać i pobrać, ale nie zmienić.</p>
			{/if}
			<DocumentStep {session} approved={quote.currentRevision > 0n} ondownload={download} />
		{:else if editing}
			<EditStep {session} />
		{:else if stage === 'import'}
			<ImportStep
				busy={reading ? 'Czytam arkusz…' : session.busy ? 'Wysyłam arkusz…' : ''}
				onsheet={(chosen) => void session.upload(chosen)}
				onmanual={() => void session.moveTo('review', true)}
			>
				{#if session.imported?.status === 'failed'}<ColumnsForm {session} />{/if}
			</ImportStep>
		{:else if stage === 'review'}
			<ReviewStep {session} />
		{:else if stage === 'details'}
			<DetailsStep {session} />
		{:else if stage === 'agent'}
			<AssistantStep {session} />
		{:else}
			<DocumentStep {session} approved={stage === 'summary'} ondownload={download} />
		{/if}
	</QuoteFrame>
{/if}
