<script lang="ts">
	import type { Snippet } from 'svelte';
	import { MediaQuery } from 'svelte/reactivity';
	import { afterNavigate } from '$app/navigation';
	import PhoneHeader from './PhoneHeader.svelte';
	import Sidebar from './Sidebar.svelte';

	let { children }: { children: Snippet } = $props();

	// The same width as `--breakpoint-desk` in app.css.
	const desk = new MediaQuery('min-width: 900px');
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
		class="min-w-0 grow px-5 pb-10 outline-none desk:px-[18px] desk:pt-5"
	>
		{@render children()}
	</main>
</div>
