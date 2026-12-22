<script lang="ts">
	import AppRoot from '#lib/app/AppRoot.svelte';
	import Shell from '#lib/app/shell/Shell.svelte';
	import Workspace from '#lib/app/Workspace.svelte';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
</script>

<AppRoot><Workspace><Shell>{@render children()}</Shell></Workspace></AppRoot>
