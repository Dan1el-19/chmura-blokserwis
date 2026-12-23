<script lang="ts">
	import QuotePage from '#lib/app/quotes/QuotePage.svelte';
	import type { PageProps } from './$types';

	let { params }: PageProps = $props();
</script>

<QuotePage id={params.id} />
