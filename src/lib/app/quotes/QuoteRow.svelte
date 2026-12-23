<script lang="ts">
	import type { ComponentProps } from 'svelte';
	import { QuotePriceMode, type Quote } from '#lib/gen/unisource/v2/quotes_pb.js';
	import { formatQuoteTotal } from '#lib/quotes/ui.js';
	import { shortDay } from '../data/quotes.js';
	import { quoteHref } from '../paths.js';
	import RowCheckbox from '../files/RowCheckbox.svelte';
	import { longPress } from '../files/long-press.js';
	import { fade } from '../ui/motion.js';
	import RowMenu from '../ui/RowMenu.svelte';
	import QuoteIcon from './QuoteIcon.svelte';

	type Props = {
		quote: Quote;
		now: Date;
		selected: boolean;
		/** Tapping anywhere selects, because something is already selected on a phone. */
		selecting: boolean;
		onselect: (range: boolean) => void;
		actions: ComponentProps<typeof RowMenu>['items'];
	};
	let { quote, now, selected, selecting, onselect, actions }: Props = $props();

	const draft = $derived(quote.draft);
	const title = $derived(draft?.title || 'Wycena');
	const date = $derived(shortDay(draft?.documentDate ?? '', now));
	const value = $derived.by(() => {
		if (!draft?.lines.length) return '';
		const total = formatQuoteTotal(draft.lines);
		return draft.priceMode === QuotePriceMode.NET ? `${total} netto` : total;
	});

	function onclick(event: MouseEvent) {
		if (!selecting && !event.shiftKey) return;
		event.preventDefault();
		onselect(event.shiftKey);
	}
</script>

<li
	transition:fade
	class={[
		'group relative flex min-h-[84px] items-start border-b border-line py-[11px] desk:min-h-12 desk:items-center desk:gap-4 desk:py-0',
		selected ? 'rounded-xl bg-selection' : 'hover:bg-hover'
	]}
	{@attach longPress(() => selected || onselect(false))}
>
	<RowCheckbox name={title} {selected} {onselect} class="-mt-[11px] h-12 w-12 desk:mt-0 desk:-mr-3 desk:w-[45px]">
		<span class={quote.number ? 'text-folder' : 'text-faint'}><QuoteIcon size={25} /></span>
	</RowCheckbox>
	<div class="min-w-0 grow desk:contents">
		<a
			href={quoteHref(quote.id)}
			{onclick}
			draggable="false"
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
	<RowMenu name={title} items={actions} class={['-mt-[11px] h-12 w-11 rounded-[14px] desk:mt-0 desk:-ml-2.5 desk:h-8 desk:w-9 desk:rounded-[9px]', selecting && 'invisible']} />
</li>

<style>
	li {
		-webkit-touch-callout: none;
	}
</style>
