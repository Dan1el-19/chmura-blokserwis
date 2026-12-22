<script lang="ts">
	import Button from './Button.svelte';
	import Failure from './Failure.svelte';
	import { loadAhead } from './load-ahead.js';

	type Props = {
		/** The list that goes on. */
		query: {
			error: unknown;
			isError: boolean;
			isFetching: boolean;
			isFetchingNextPage: boolean;
			isFetchNextPageError: boolean;
			hasNextPage: boolean;
			fetchNextPage: () => Promise<unknown>;
			refetch: () => Promise<unknown>;
		};
		/** Rows on screen. */
		count: number;
	};
	let { query, count }: Props = $props();

	function loadNext() {
		if (!query.isFetching) void query.fetchNextPage();
	}

	function retry() {
		void (query.isFetchNextPageError ? query.fetchNextPage() : query.refetch());
	}
</script>

{#if query.isError}
	<Failure error={query.error} {retry} busy={query.isFetching} />
{:else if query.hasNextPage}
	<div class="flex justify-center py-6" {@attach loadAhead(count, loadNext)}>
		<Button disabled={query.isFetchingNextPage} onclick={() => query.fetchNextPage()}>
			{query.isFetchingNextPage ? 'Wczytuję' : 'Pokaż więcej'}
		</Button>
	</div>
{/if}
