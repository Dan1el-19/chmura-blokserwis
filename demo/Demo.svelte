<script lang="ts">
	import '#lib/app/app.css';
	import AppRoot from '#lib/app/AppRoot.svelte';
	import FilesPage from '#lib/app/files/FilesPage.svelte';
	import QuotePage from '#lib/app/quotes/QuotePage.svelte';
	import QuotesPage from '#lib/app/quotes/QuotesPage.svelte';
	import SettingsPage from '#lib/app/settings/SettingsPage.svelte';
	import Shell from '#lib/app/shell/Shell.svelte';
	import TrashPage from '#lib/app/trash/TrashPage.svelte';
	import Workspace from '#lib/app/Workspace.svelte';
	import { page } from './state.svelte.js';

	const path = $derived(page.url.pathname);
</script>

<AppRoot><Workspace><Shell>
	{#if path === '/'}<FilesPage view="shared" />
	{:else if path === '/personal'}<FilesPage view="personal" />
	{:else if path === '/trash'}<TrashPage />
	{:else if path === '/settings'}<SettingsPage />
	{:else if path === '/wyceny'}<QuotesPage />
	{:else}<QuotePage id={decodeURIComponent(path.split('/').at(-1)!)} />{/if}
</Shell></Workspace></AppRoot>
