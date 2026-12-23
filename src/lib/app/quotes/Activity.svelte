<script lang="ts">
	import type { GetQuoteOperationResponse } from '#lib/gen/unisource/v2/quotes_pb.js';
	import { partialDescription, researchSources } from '#lib/quotes/ai-progress.js';
	import { isPending } from '#lib/quotes/ui.js';
	import Button from '../ui/Button.svelte';
	import Disclosure from '../ui/Disclosure.svelte';
	import Spinner from '../ui/Spinner.svelte';
	import Markdown from './Markdown.svelte';

	let { operation, onstop }: { operation: GetQuoteOperationResponse; onstop: () => void } = $props();

	/** How work that brought nothing ended. */
	const ENDINGS: Record<string, { title: string; note: string }> = {
		conflict: { title: 'Wycena zmieniła się w trakcie pracy asystenta', note: 'Twoje zmiany są zapisane. Możesz spróbować ponownie.' },
		uncertain: { title: 'Nie wiadomo, czy asystent skończył', note: 'Nowa próba może zostać ponownie rozliczona.' },
		cancelled: { title: 'Zatrzymano asystenta', note: 'Możesz spróbować ponownie.' },
		failed: { title: 'Asystent nie przygotował opisu', note: 'Możesz spróbować ponownie.' }
	};

	const active = $derived(isPending(operation.status));
	const ending = $derived(ENDINGS[operation.status]);
	const events = $derived(operation.events.filter(({ kind }) => kind !== 'text'));
	const latest = $derived(events.at(-1)?.text);
	const sections = $derived(partialDescription(operation.partialJson));
	const sources = $derived(
		researchSources([
			...operation.searches,
			{ sources: operation.events.flatMap(({ title, url }) => (url ? [{ title, url }] : [])) }
		])
	);
	const without = $derived(
		{
			disabled: 'Wyszukiwanie w internecie jest wyłączone.',
			no_results: 'Nie znaleziono stron o tych pozycjach.'
		}[operation.researchStatus]
	);
	const detailed = $derived(events.length > 0 || operation.searches.length > 0 || Boolean(without));
</script>

{#if active}
	<div class="flex items-center gap-[13px] pt-1.5 pb-3">
		<Spinner />
		<div role="status" class="min-w-0 grow">
			<div class="font-semibold">Asystent przygotowuje opis</div>
			<div class="text-sm wrap-anywhere text-muted">{latest || 'Czyta pozycje i strony producentów.'}</div>
		</div>
		<Button class="desk:h-11" onclick={onstop}>Zatrzymaj</Button>
	</div>
{:else if ending}
	<div role="status" class="pt-1.5 pb-3">
		<div class="font-semibold">{ending.title}</div>
		<div class="text-sm text-muted">{ending.note}</div>
	</div>
{/if}

{#if active && (operation.partialText || sections.length)}
	<div role="group" aria-label="Powstający opis" class="pb-3 text-muted">
		{#if operation.partialText}
			<Markdown text={operation.partialText} />
		{:else}
			{#each sections as { label, text } (label)}
				<div class="pb-3">
					<div class="font-semibold text-ink">{label}</div>
					<Markdown {text} />
				</div>
			{/each}
		{/if}
	</div>
{/if}

{#if detailed}
	<Disclosure label="Co zrobił asystent">
		<div class="grid gap-3 text-sm text-muted">
			{#if events.length}
				<ol class="grid gap-1.5">
					{#each events as { sequence, text } (sequence)}<li class="wrap-anywhere">{text}</li>{/each}
				</ol>
			{/if}
			{#if operation.searches.length}
				<ul aria-label="Wyszukiwanie w internecie" class="grid gap-1.5">
					{#each operation.searches as { item, status, sources: found }, index (index)}
						<li class="wrap-anywhere">
							<span class="text-ink">{item}</span>:
							{status === 'searching' ? 'szuka stron' : status === 'completed' ? `znalezione strony: ${found.length}` : 'brak wyników'}
						</li>
					{/each}
				</ul>
			{:else if without}
				<p>{without} Opis powstaje na podstawie pozycji.</p>
			{/if}
			{#if sources.length}
				<div>
					<div class="font-medium text-ink">Źródła</div>
					<ul aria-label="Źródła">
						{#each sources as { title, url } (url)}
							<li class="py-1">
								<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- an address outside the app -->
								<a href={url} target="_blank" rel="noopener noreferrer" class="wrap-anywhere text-link hover:underline">{title}</a>
							</li>
						{/each}
					</ul>
				</div>
			{/if}
		</div>
	</Disclosure>
{/if}
