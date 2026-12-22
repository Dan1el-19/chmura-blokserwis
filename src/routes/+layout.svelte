<script lang="ts">
	import '#lib/app/app.css';
	import favicon from '#lib/assets/favicon.svg';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
</script>

<svelte:head>
	<title>Chmura Blokserwis</title>
	<meta name="robots" content="noindex" />
	<link rel="icon" href={favicon} />
</svelte:head>

{@render children()}
