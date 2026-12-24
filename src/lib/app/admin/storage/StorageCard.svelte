<script lang="ts">
	import { createQuery } from '@tanstack/svelte-query';
	import { getAccount } from '../../auth/session.svelte.js';
	import { storageSettingsOptions } from '../../data/settings.js';
	import CardQuery from '../CardQuery.svelte';
	import LimitsForm from './LimitsForm.svelte';
	import StoragePlace from './StoragePlace.svelte';

	const account = getAccount();
	const settings = createQuery(() => storageSettingsOptions(account));
</script>

<section class="pt-5 desk:px-2.5 desk:pt-2" aria-labelledby="limity">
	<h2 id="limity" class="text-[1.0625rem] font-semibold">Limity magazynu</h2>
	<p class="mt-1 mb-4 max-w-[62ch] leading-normal text-muted">Niższy limit nie usuwa plików, które już są w chmurze.</p>
	<CardQuery query={settings}>
		{#snippet children(data)}<LimitsForm settings={data} />{/snippet}
	</CardQuery>
</section>

<StoragePlace />
