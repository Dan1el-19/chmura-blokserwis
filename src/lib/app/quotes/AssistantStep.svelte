<script lang="ts">
	import type { QuoteDraftSession } from '#lib/quotes/draft-session.svelte.js';
	import Activity from './Activity.svelte';
	import Chat from './Chat.svelte';
	import Proposal from './Proposal.svelte';

	let { session }: { session: QuoteDraftSession } = $props();

	const assistant = $derived(session.assistant);
</script>

<div class="max-w-[760px] pt-2 desk:pt-0">
	{#if assistant.operation}
		<Activity operation={assistant.operation} onstop={() => void assistant.stop()} />
	{:else}
		<p class="max-w-[62ch] pb-5 leading-normal text-muted">
			Asystent napisze opis rozwiązania i zakres prac na podstawie pozycji. Nic nie zmieni bez Twojej zgody.
		</p>
	{/if}
	{#if assistant.proposal}<Proposal {session} proposal={assistant.proposal} />{/if}
	<Chat {assistant} disabled={session.blocked || assistant.active} />
</div>
