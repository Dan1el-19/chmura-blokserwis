<script lang="ts">
	import type { Snippet } from 'svelte';
	import { afterNavigate } from '$app/navigation';
	import { desk } from '../ui/desk.js';
	import PhoneHeader from './PhoneHeader.svelte';
	import Sidebar from './Sidebar.svelte';
	import TransferCard from './TransferCard.svelte';
	import TransferDialog from './TransferDialog.svelte';

	let { children }: { children: Snippet } = $props();

	let menuOpen = $state(false);

	afterNavigate(() => {
		menuOpen = false;
	});
</script>

<a
	href="#tresc"
	class="sr-only z-50 rounded-xl bg-canvas p-3 shadow-pop focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
>
	Przejdź do treści
</a>
<div class="flex min-h-dvh flex-col desk:flex-row">
	{#if desk.current}<Sidebar />{:else}<PhoneHeader bind:open={menuOpen} />{/if}
	<main
		id="tresc"
		tabindex="-1"
		inert={menuOpen && !desk.current}
		class="min-w-0 grow overflow-x-clip px-5 pb-[108px] outline-none desk:px-[18px]"
	>
		{@render children()}
	</main>
</div>
{#if !desk.current}<TransferCard phone />{/if}
<TransferDialog />
