<script lang="ts">
	import { Sparkle } from 'phosphor-svelte';
	import type { GetQuoteOperationResponse, QuoteScopeSection } from '#lib/gen/unisource/v2/quotes_pb.js';
	import type { QuoteDraftSession } from '#lib/quotes/draft-session.svelte.js';
	import Button from '../ui/Button.svelte';
	import Disclosure from '../ui/Disclosure.svelte';
	import PdfView from './PdfView.svelte';
	import Markdown from './Markdown.svelte';

	let { session, proposal }: { session: QuoteDraftSession; proposal: GetQuoteOperationResponse } = $props();

	const draft = $derived(session.draft!);
	const document = $derived(session.document);
	const sections = $derived(proposal.proposedScopeSections);
	/** Names and descriptions of lines that would change. */
	const changes = $derived(
		proposal.proposedLineTexts.flatMap(({ lineIndex, name, description }) => {
			const line = draft.lines[lineIndex];
			if (!line || (line.name === name && line.description === description)) return [];
			return [{ lineIndex, from: line, name, description }];
		})
	);
	const pdf = $derived(document.proposal?.operationId === proposal.operationId ? document.proposal.bytes : undefined);
	const problem = $derived(
		document.proposalError?.operationId === proposal.operationId ? document.proposalError.message : undefined
	);
</script>

{#snippet texts(items: QuoteScopeSection[])}
	{#each items as { heading, body }, index (index)}
		<div class="pt-4 first:pt-0">
			<div class="font-semibold wrap-anywhere">{heading}</div>
			<div class="pt-[3px] text-muted"><Markdown text={body} /></div>
		</div>
	{/each}
{/snippet}

<section aria-labelledby="propozycja" class="mb-6 rounded-[20px] bg-hover px-[22px] pt-5 pb-3 inset-ring inset-ring-line">
	<h3 id="propozycja" class="flex items-center gap-2.5 pb-4 font-semibold">
		<Sparkle size={20} weight="fill" class="text-focus" aria-hidden="true" />Propozycja opisu
	</h3>
	{#if session.assistant.stale}
		<p role="status" class="pb-4 leading-normal">Wycena zmieniła się po przygotowaniu tej propozycji, więc nie można jej zastosować.</p>
	{/if}
	{@render texts(sections)}
	<div class="pt-3">
		{#if changes.length}
			<Disclosure label="Zmiany w pozycjach ({changes.length})">
				<ul class="grid gap-2.5">
					{#each changes as { lineIndex, from, name, description } (lineIndex)}
						<li class="wrap-anywhere">
							{#if from.name !== name}<div class="text-muted line-through">{from.name}</div>{/if}
							<div class="font-medium">{name}</div>
							{#if from.description !== description}<div class="text-sm text-muted">{description || 'Bez opisu'}</div>{/if}
						</li>
					{/each}
				</ul>
			</Disclosure>
		{/if}
		{#if sections.length}
			<Disclosure label="Obecny opis">
				{#if draft.scopeSections.length}
					{@render texts(draft.scopeSections)}
				{:else}
					<p class="text-muted">Wycena nie ma jeszcze opisu.</p>
				{/if}
			</Disclosure>
		{/if}
		{#if pdf}
			<Disclosure label="PDF z tą propozycją"><PdfView name="Propozycja" bytes={pdf} /></Disclosure>
		{:else if problem}
			<div class="flex flex-wrap items-center gap-3 pb-3">
				<p role="status" class="grow text-muted">{problem}</p>
				<Button onclick={() => void document.prepareProposal(proposal.operationId, proposal.draftVersion, true)}>Ponów PDF</Button>
			</div>
		{/if}
	</div>
</section>
