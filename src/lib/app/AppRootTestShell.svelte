<script lang="ts">
	import type { QueryClient } from '@tanstack/svelte-query';
	import AppRoot from './AppRoot.svelte';
	import AppRootTestChild from './AppRootTestChild.svelte';

	let { onclient }: { onclient: (client: QueryClient) => void } = $props();
</script>

<AppRoot><AppRootTestChild {onclient} /></AppRoot>
