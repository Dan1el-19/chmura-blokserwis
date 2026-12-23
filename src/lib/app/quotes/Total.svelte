<script lang="ts">
	import { formatQuoteTotal } from '#lib/quotes/ui.js';

	let { lines, net = false }: { lines: { quantity: string; unitPrice: string }[]; net?: boolean } = $props();
</script>

<div class="flex flex-wrap items-baseline justify-between gap-x-4 pt-[18px] desk:px-2.5">
	<span class="text-muted">Łączna wartość {net ? 'netto' : 'brutto'}</span>
	<span class="text-[1.4375rem] font-semibold tracking-[-0.01em] tabular-nums">{formatQuoteTotal(lines)}</span>
</div>
