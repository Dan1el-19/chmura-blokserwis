<script lang="ts">
	import type { ComponentProps } from 'svelte';
	import { QuotePriceMode, type Quote } from '#lib/gen/unisource/v2/quotes_pb.js';
	import { formatQuoteTotal } from '#lib/quotes/ui.js';
	import { shortDay } from '../data/quotes.js';
	import { quoteHref } from '../paths.js';
	import RowCheckbox from '../files/RowCheckbox.svelte';
	import { longPress } from '../files/long-press.js';
	import RowMenu from '../ui/RowMenu.svelte';
	import { rowFade } from '../ui/slide-rows.js';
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
	transition:rowFade
	class={[
		'group relative flex min-h-[68px] items-center border-b border-line desk:min-h-[49px] desk:gap-4',
		selected ? 'rounded-xl bg-selection' : 'hover:bg-hover'
	]}
	{@attach longPress(() => selected || onselect(false))}
>
	<RowCheckbox name={title} {selected} {onselect} class="w-12 self-stretch desk:-mr-3 desk:w-[45px]">
		<span class={quote.number ? 'text-folder' : 'text-faint'}><QuoteIcon size={25} /></span>
	</RowCheckbox>
	<!-- The phone shows only what tells quotes apart; the number and the date wait in the open quote. -->
	<div class="min-w-0 grow py-2.5 desk:contents">
		<a
			href={quoteHref(quote.id)}
			{onclick}
			draggable="false"
			{title}
			class="block truncate leading-[1.3] font-medium after:absolute after:inset-0 desk:min-w-0 desk:grow desk:basis-0"
		>
			<span class="text-base desk:text-[0.9375rem]">{title}</span>
		</a>
		<!-- With enlarged text the price goes under the client instead of squeezing it. -->
		<div class="flex flex-wrap items-baseline gap-x-3 pt-0.5 desk:contents">
			<span class="min-w-0 grow basis-20 truncate text-sm text-muted desk:w-[24%] desk:shrink-0 desk:grow-0 desk:basis-auto desk:text-[0.9375rem] desk:leading-[1.35]" title={draft?.client}>
				{draft?.client || 'Bez klienta'}
			</span>
			<span class={['sr-only shrink-0 desk:not-sr-only desk:w-[118px]', quote.number ? 'desk:text-ink' : 'text-muted']}>{quote.number || 'Szkic'}</span>
			<span class="hidden w-[94px] shrink-0 text-muted desk:block">{date}</span>
			<span class="ml-auto text-[0.9375rem] font-medium desk:ml-0 desk:w-[148px] desk:shrink-0 desk:text-right">{value}</span>
		</div>
	</div>
	<RowMenu name={title} items={actions} class={['h-[59px] w-11 rounded-[14px] desk:-ml-2.5 desk:h-8 desk:w-9 desk:rounded-[9px]', selecting && 'invisible']} />
</li>

<style>
	li {
		-webkit-touch-callout: none;
	}
</style>
