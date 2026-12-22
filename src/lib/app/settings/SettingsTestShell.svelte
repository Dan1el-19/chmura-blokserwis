<script lang="ts">
	import '../app.css';
	import AppRoot from '../AppRoot.svelte';
	import Workspace from '../Workspace.svelte';
	import SettingsPage from './SettingsPage.svelte';

	let { visible = true }: { visible?: boolean } = $props();
</script>

<AppRoot><Workspace>{#if visible}<SettingsPage />{/if}</Workspace></AppRoot>
