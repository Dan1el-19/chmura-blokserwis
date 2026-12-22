<script lang="ts">
	import AppRoot from '#lib/app/AppRoot.svelte';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
</script>

<AppRoot>{@render children()}</AppRoot>
