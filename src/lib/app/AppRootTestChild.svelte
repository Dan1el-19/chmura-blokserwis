<script lang="ts">
	import { useQueryClient, type QueryClient } from '@tanstack/svelte-query';
	import { onMount } from 'svelte';
	import { getAppSession } from './auth/session.svelte.js';

	let { onclient }: { onclient: (client: QueryClient) => void } = $props();
	const client = useQueryClient();
	const session = getAppSession();

	onMount(() => onclient(client));
</script>

<p>Pliki osoby {session.account?.userId}</p>
