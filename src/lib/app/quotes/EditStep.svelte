<script lang="ts">
	import type { QuoteDraftSession } from '#lib/quotes/draft-session.svelte.js';
	import DocumentFields from './DocumentFields.svelte';
	import LineFields from './LineFields.svelte';
	import ScopeFields from './ScopeFields.svelte';

	let { session }: { session: QuoteDraftSession } = $props();
</script>

<!-- Not disabled while saving: that would take the keyboard away in the middle of a word. -->
<fieldset disabled={session.busy} class="grid max-w-[940px] min-w-0 gap-8 pt-1 desk:gap-[38px] desk:pt-1.5">
	<legend class="sr-only">Dane wyceny</legend>
	<DocumentFields {session} />
	<section aria-labelledby="pozycje" class="min-w-0">
		<h3 id="pozycje" class="text-[1.0625rem] font-semibold desk:pb-1">Pozycje</h3>
		<LineFields {session} />
	</section>
	<section aria-labelledby="opis" class="min-w-0">
		<h3 id="opis" class="pb-3.5 text-[1.0625rem] font-semibold">Opis rozwiązania i zakres prac</h3>
		<ScopeFields {session} />
	</section>
</fieldset>
