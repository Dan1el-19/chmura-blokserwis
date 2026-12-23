<script lang="ts">
	import type { QuoteDraftSession } from '#lib/quotes/draft-session.svelte.js';
	import { formatQuoteLineValue, formatQuotePrice } from '#lib/quotes/ui.js';
	import Total from './Total.svelte';

	let { session }: { session: QuoteDraftSession } = $props();

	const imported = $derived(session.reviewing ? session.imported : undefined);

	function warningText(warning: string): string {
		if (warning !== 'source_total_mismatch') return warning;
		return imported?.sourceTotal
			? `Suma pozycji (${imported.baseTotal} zł) różni się od sumy w arkuszu (${imported.sourceTotal} zł).`
			: 'Suma pozycji różni się od sumy w arkuszu.';
	}
</script>

<div class="max-w-[940px]">
	{#each imported?.warnings ?? [] as warning, index (index)}
		<p role="alert" class="mb-3 rounded-2xl bg-fill px-4 py-3 leading-normal">{warningText(warning)}</p>
	{/each}
	{#if session.lines.length}
		<div class="desk:-mx-2.5">
			<div aria-hidden="true" class="hidden h-[38px] items-center gap-4 border-b border-line px-2.5 text-sm text-muted desk:flex">
				<span class="grow">Nazwa</span>
				<span class="w-[60px] text-right">Ilość</span>
				<span class="w-[130px] text-right">Cena brutto</span>
				<span class="w-[130px] text-right">Wartość</span>
			</div>
			<ul aria-label="Pozycje" class="tabular-nums">
				{#each session.lines as line, index (index)}
					<li class="flex min-h-[62px] items-center gap-4 border-b border-line py-[9px] desk:min-h-[58px] desk:px-2.5 desk:py-2">
						<div class="min-w-0 grow">
							<div class="text-base font-medium wrap-anywhere desk:text-[0.9375rem]">{line.name}</div>
							{#if line.description}<div class="text-sm wrap-anywhere text-muted">{line.description}</div>{/if}
							<div class="text-sm text-muted desk:hidden">{line.quantity} × {formatQuotePrice(line.unitPrice)}</div>
						</div>
						<span class="hidden w-[60px] shrink-0 text-right text-muted desk:block">{line.quantity}</span>
						<span class="hidden w-[130px] shrink-0 text-right text-muted desk:block">{formatQuotePrice(line.unitPrice)}</span>
						<span class="shrink-0 font-medium whitespace-nowrap desk:w-[130px] desk:text-right">
							{formatQuoteLineValue(line.quantity, line.unitPrice)}
						</span>
					</li>
				{/each}
			</ul>
			<Total lines={session.lines} />
		</div>
	{:else}
		<p class="py-7 text-muted">Ta wycena nie ma jeszcze pozycji. Dodaj je przyciskiem „Edytuj pozycje”.</p>
	{/if}
</div>
