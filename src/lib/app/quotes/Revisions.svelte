<script lang="ts">
	import type { QuoteDraftSession } from '#lib/quotes/draft-session.svelte.js';
	import { isPending } from '#lib/quotes/ui.js';
	import { dayOf } from '../data/quotes.js';
	import Button from '../ui/Button.svelte';

	type Props = {
		session: QuoteDraftSession;
		/** Old quotes can show each revision in place. */
		onshow?: (revision: bigint) => void;
		ondownload: (revision: bigint) => void;
	};
	let { session, onshow, ondownload }: Props = $props();

	const document = $derived(session.document);
</script>

<section aria-labelledby="rewizje" class="pt-[26px]">
	<h3 id="rewizje" class="pb-1 text-[1.0625rem] font-semibold">Zatwierdzone wersje</h3>
	<ul aria-labelledby="rewizje">
		{#each document.revisions as { revision, publishedAt } (revision)}
			{const pdf = $derived(document.revisionPdfs[String(revision)])}
			{const name = $derived(`Wersja ${revision}`)}
			<li class="flex min-h-14 flex-wrap items-center gap-2 border-b border-line py-1.5">
				<div class="min-w-0 grow">
					<div class="font-medium">{name}</div>
					<div class="text-sm text-muted">{dayOf(publishedAt)}</div>
				</div>
				{#if onshow}<Button aria-label="Pokaż: {name}" onclick={() => onshow(revision)}>Pokaż</Button>{/if}
				{#if pdf?.status === 'succeeded'}
					<Button aria-label="Pobierz PDF: {name}" onclick={() => ondownload(revision)}>Pobierz PDF</Button>
				{:else if pdf?.status === 'failed'}
					<span class="text-sm text-danger">PDF się nie utworzył</span>
					<Button aria-label="Ponów PDF: {name}" disabled={session.busy} onclick={() => void document.retryRevision(revision)}>Ponów PDF</Button>
				{:else if isPending(pdf?.status)}
					<span role="status" class="text-sm text-muted">Tworzy się PDF…</span>
				{/if}
			</li>
		{/each}
	</ul>
	{#if document.newer || document.older}
		<div class="flex gap-2 pt-3">
			<Button disabled={!document.newer} onclick={() => void document.turn(-1)}>Nowsze</Button>
			<Button disabled={!document.older} onclick={() => void document.turn(1)}>Starsze</Button>
		</div>
	{/if}
</section>
