<script lang="ts">
	import { createQuery } from '@tanstack/svelte-query';
	import { getAccount } from '../../auth/session.svelte.js';
	import { applicationOptions } from '../../data/admin.js';
	import CardQuery from '../CardQuery.svelte';
	import ApplicationSettings from './ApplicationSettings.svelte';

	const account = getAccount();
	const application = createQuery(() => applicationOptions(account));
</script>

<CardQuery query={application}>
	{#snippet children(data)}<ApplicationSettings {data} />{/snippet}
</CardQuery>
