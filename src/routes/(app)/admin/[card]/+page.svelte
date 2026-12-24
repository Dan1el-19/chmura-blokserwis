<script lang="ts">
	import CardPage from '#lib/app/admin/CardPage.svelte';
	import type { PageProps } from './$types';

	let { params }: PageProps = $props();
</script>

<CardPage id={params.card} />
