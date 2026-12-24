<script lang="ts">
	import '../app.css';
	import AppRoot from '../AppRoot.svelte';
	import Workspace from '../Workspace.svelte';
	import AdminPage from './AdminPage.svelte';
	import CardPage from './CardPage.svelte';

	/** Without `card` it shows the list of cards. */
	let { card, visible = true }: { card?: string; visible?: boolean } = $props();
</script>

<AppRoot><Workspace>{#if visible}{#if card}<CardPage id={card} />{:else}<AdminPage />{/if}{/if}</Workspace></AppRoot>
