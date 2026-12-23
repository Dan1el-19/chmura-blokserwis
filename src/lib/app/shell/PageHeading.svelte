<script lang="ts">
	import type { Snippet } from 'svelte';
	import { getPageTitle } from './title.svelte.js';

	/** The title of a page without a path; on the phone the header shows it instead. */
	let { name, children }: { name: string; /** What can be done here. */ children?: Snippet } = $props();

	getPageTitle().show(() => ({ name }));
</script>

<svelte:head>
	<title>{name} | Chmura Blokserwis</title>
</svelte:head>

<div class="hidden h-[84px] items-center justify-between px-2.5 desk:flex">
	<h1 class="text-[1.5625rem] leading-[1.2] font-semibold tracking-[-0.01em]">{name}</h1>
	{@render children?.()}
</div>
