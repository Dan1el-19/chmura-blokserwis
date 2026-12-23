<script lang="ts">
	import { QuotePriceMode, type Quote } from '#lib/gen/unisource/v2/quotes_pb.js';
	import { formatQuoteTotal } from '#lib/quotes/ui.js';
	import { shortDay } from '../data/quotes.js';
	import { quoteHref } from '../paths.js';
	import QuoteIcon from './QuoteIcon.svelte';

	let { quote, now }: { quote: Quote; now: Date } = $props();

	const draft = $derived(quote.draft);
	const title = $derived(draft?.title || 'Wycena');
	const date = $derived(shortDay(draft?.documentDate ?? '', now));
	const value = $derived.by(() => {
		if (!draft?.lines.length) return '';
		const total = formatQuoteTotal(draft.lines);
		return draft.priceMode === QuotePriceMode.NET ? `${total} netto` : total;
	});
</script>

<li
	class="relative flex min-h-[84px] items-start gap-[13px] border-b border-line px-2.5 py-[11px] hover:bg-hover desk:min-h-12 desk:items-center desk:gap-4 desk:py-0"
>
	<span class={['mt-px desk:mt-0 desk:-mr-0.5', quote.number ? 'text-folder' : 'text-faint']}><QuoteIcon size={25} /></span>
	<div class="min-w-0 grow desk:contents">
		<a
			href={quoteHref(quote.id)}
			{title}
			class="block leading-[1.3] font-medium wrap-anywhere after:absolute after:inset-0 desk:min-w-0 desk:grow desk:basis-0 desk:truncate"
		>
			<span class="text-base desk:text-[0.9375rem]">{title}</span>
		</a>
		<div class="text-sm wrap-anywhere text-muted desk:hidden">{[draft?.client, date].filter(Boolean).join(', ')}</div>
		<div class="hidden w-[24%] shrink-0 truncate text-muted desk:block" title={draft?.client}>
			{draft?.client || 'Bez klienta'}
		</div>
		<div class="flex items-baseline justify-between gap-3 pt-[3px] desk:contents">
			<span class={['text-sm desk:w-[118px] desk:shrink-0 desk:text-[0.9375rem]', quote.number ? 'text-muted desk:text-ink' : 'text-muted']}>
				{quote.number || 'Szkic'}
			</span>
			<span class="hidden w-[94px] shrink-0 text-muted desk:block">{date}</span>
			<span class="text-base font-medium desk:w-[148px] desk:shrink-0 desk:text-right desk:text-[0.9375rem]">{value}</span>
		</div>
	</div>
</li>
