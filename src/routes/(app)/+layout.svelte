<script lang="ts">
	import AppRoot from '#lib/app/AppRoot.svelte';
	import Shell from '#lib/app/shell/Shell.svelte';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
</script>

<AppRoot><Shell>{@render children()}</Shell></AppRoot>
