<script lang="ts">
	import '../app.css';
	import AppRoot from '../AppRoot.svelte';
	import Workspace from '../Workspace.svelte';
	import FilesPage from './FilesPage.svelte';

	let { view }: { view: 'shared' | 'personal' } = $props();
</script>

<AppRoot><Workspace><FilesPage {view} /></Workspace></AppRoot>
