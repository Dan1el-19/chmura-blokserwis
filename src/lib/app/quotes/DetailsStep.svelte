<script lang="ts">
	import type { QuoteDraftSession } from '#lib/quotes/draft-session.svelte.js';
	import DocumentFields from './DocumentFields.svelte';

	let { session }: { session: QuoteDraftSession } = $props();
</script>

<div class="max-w-[940px] pt-2 desk:pt-0">
	<DocumentFields {session} />
	<p class="max-w-[62ch] pt-[22px] leading-normal text-muted desk:pt-[26px]">
		Asystent może przygotować opis rozwiązania i zakres prac na podstawie pozycji. Sprawdzisz go przed zastosowaniem.
	</p>
</div>
