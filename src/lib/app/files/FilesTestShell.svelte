<script lang="ts">
	import '../app.css';
	import AppRoot from '../AppRoot.svelte';
	import FilesPage from './FilesPage.svelte';

	let { view }: { view: 'shared' | 'personal' } = $props();
</script>

<AppRoot><FilesPage {view} /></AppRoot>
