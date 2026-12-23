<script lang="ts">
	import { page } from '$app/state';
	import ClientPage from '#lib/app/client/ClientPage.svelte';
	import ClosedLink from '#lib/app/client/ClosedLink.svelte';

	const address = $derived(page.params.address!);
</script>

{#key address}
	<svelte:boundary>
		<ClientPage
			{address}
			folderId={page.url.searchParams.get('folder') ?? undefined}
			fileId={page.url.searchParams.get('plik') ?? undefined}
		/>
		<!-- eslint-disable-next-line @typescript-eslint/no-unused-vars -->
		{#snippet failed(_error, reset)}<ClosedLink {address} state="unavailable" onretry={reset} />{/snippet}
	</svelte:boundary>
{/key}
