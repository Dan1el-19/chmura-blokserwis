<script lang="ts">
	import { QuotePriceMode } from '#lib/gen/unisource/v2/quotes_pb.js';
	import type { QuoteDraftSession } from '#lib/quotes/draft-session.svelte.js';
	import { formatQuoteTotal } from '#lib/quotes/ui.js';
	import { longDay } from '../data/quotes.js';
	import Button from '../ui/Button.svelte';
	import { desk } from '../ui/desk.js';
	import OldQuote from './OldQuote.svelte';
	import PdfView from './PdfView.svelte';
	import Revisions from './Revisions.svelte';

	type Props = {
		session: QuoteDraftSession;
		/** Shows the approved document, not the draft. */
		approved: boolean;
		ondownload: (revision: bigint) => void;
	};
	let { session, approved, ondownload }: Props = $props();

	const quote = $derived(session.quote!);
	const draft = $derived(quote.draft!);
	const document = $derived(session.document);
	const title = $derived(draft.title || 'Wycena');
	const state = $derived(
		quote.archived
			? 'W archiwum'
			: approved
				? 'Zatwierdzona wycena'
				: quote.currentRevision
					? 'Zmiany przed zatwierdzeniem'
					: 'Szkic, przed zatwierdzeniem'
	);
	const total = $derived(draft.lines.length ? formatQuoteTotal(draft.lines) : '—');
	const listed = $derived(
		document.revisions.length > 1 ||
			(session.old && document.revisions.length > 0) ||
			Object.values(document.revisionPdfs).some((pdf) => pdf?.status === 'failed')
	);
	const facts = $derived([
		{ label: 'Klient', value: draft.client || 'Bez klienta' },
		{ label: 'Data dokumentu', value: longDay(draft.documentDate) || 'Bez daty' },
		{ label: 'Pozycje', value: String(draft.lines.length) }
	]);
</script>

{#snippet view()}
	{#if document.error}
		<div role="alert" class="flex flex-col items-start gap-3 py-5">
			<p class="text-danger">{document.error}</p>
			{#if !quote.archived}<Button onclick={() => void document.retry()}>Spróbuj ponownie</Button>{/if}
		</div>
	{:else if session.old && document.html}
		<OldQuote name={title} html={document.html} />
	{:else if document.bytes && !session.old}
		<PdfView
			name={quote.number || title}
			bytes={document.bytes}
			onshown={(bytes) => document.shown(bytes)}
			onfailed={(bytes) => document.failedToShow(bytes)}
		/>
	{:else}
		<p role="status" class="grid h-60 place-items-center text-muted">Przygotowuję dokument…</p>
	{/if}
{/snippet}

{#if desk.current}
	<div class="flex items-start gap-[34px]">
		<div class="min-w-0 grow basis-0">
			<div class="text-muted">{state}</div>
			<div class="pt-1 pb-6 text-[1.3125rem] leading-tight font-semibold wrap-anywhere">{quote.number || title}</div>
			<dl>
				{#each facts as { label, value } (label)}
					<div class="flex min-h-[46px] items-center gap-4 border-b border-line py-1.5">
						<dt class="shrink-0 grow text-muted">{label}</dt>
						<dd class="text-right wrap-anywhere">{value}</dd>
					</div>
				{/each}
			</dl>
			<div class="pt-[26px] text-muted">Łączna wartość {draft.priceMode === QuotePriceMode.NET ? 'netto' : 'brutto'}</div>
			<div class="text-[1.9375rem] font-semibold tracking-[-0.02em] tabular-nums">{total}</div>
			{#if listed}<Revisions {session} {ondownload} onshow={session.old ? (revision) => void document.show(revision) : undefined} />{/if}
		</div>
		<div class="w-[635px] max-w-[60%] shrink-0">{@render view()}</div>
	</div>
{:else}
	<div class="flex items-end justify-between gap-3 pt-2 pb-[18px]">
		<div class="min-w-0">
			<div class="text-sm wrap-anywhere text-muted">{[draft.client, longDay(draft.documentDate)].filter(Boolean).join(', ')}</div>
			<div class="text-[1.6875rem] leading-tight font-semibold tracking-[-0.02em] tabular-nums">{total}</div>
		</div>
		<span class="shrink-0 pb-1.5 text-sm text-muted">{quote.archived ? 'W archiwum' : quote.number || 'Szkic'}</span>
	</div>
	{@render view()}
	{#if listed}<Revisions {session} {ondownload} onshow={session.old ? (revision) => void document.show(revision) : undefined} />{/if}
{/if}
