<script lang="ts">
	import type { QuoteDraftSession } from '#lib/quotes/draft-session.svelte.js';
	import Field from '../ui/Field.svelte';

	let { session }: { session: QuoteDraftSession } = $props();

	const draft = $derived(session.draft!);
	const missing = (value: string) => (session.attempted && !value.trim() ? 'Uzupełnij to pole.' : undefined);
	const oninput = () => session.changed();
</script>

<div class="grid items-start gap-4 desk:grid-cols-[1fr_1fr_190px]">
	<Field label="Nazwa wyceny" size="compact" bind:value={draft.title} error={missing(draft.title)} {oninput} />
	<Field label="Klient" size="compact" bind:value={draft.client} error={missing(draft.client)} {oninput} />
	<Field
		label="Data dokumentu"
		size="compact"
		type="date"
		bind:value={draft.documentDate}
		error={missing(draft.documentDate)}
		{oninput}
	/>
</div>
