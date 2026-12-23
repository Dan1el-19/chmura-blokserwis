<script lang="ts">
	import { NewQuote } from '#lib/quotes/new-quote.svelte.js';
	import ImportStep from './ImportStep.svelte';
	import QuoteFrame from './QuoteFrame.svelte';

	let { oncreated }: { oncreated: (id: string, sheet?: File) => void } = $props();

	const quote = new NewQuote();

	async function create(sheet?: File) {
		const id = await quote.create(sheet);
		if (id) oncreated(id, sheet);
	}
</script>

<QuoteFrame
	title="Nowa wycena"
	step="Import danych"
	stage="import"
	furthest={0}
	actions={[]}
	error={quote.error}
	place={{ path: ['quotes', 'nowa'] }}
>
	<ImportStep
		busy={quote.creating ? 'Tworzę wycenę…' : ''}
		onsheet={create}
		onmanual={() => create()}
	/>
</QuoteFrame>
