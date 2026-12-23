<script lang="ts">
	import { createQuery } from '@tanstack/svelte-query';
	import { UploadMode } from '#lib/gen/unisourcecfl/upload/v1/upload_pb.js';
	import { getAccount } from '../auth/session.svelte.js';
	import { limitsOptions, storageSettingsOptions } from '../data/settings.js';
	import { readUploadMode, saveUploadMode } from '../data/upload-mode.js';
	import { formatSize } from '../files/format.js';
	import PageHeading from '../shell/PageHeading.svelte';
	import { getScreens } from '../shell/screens.js';
	import Failure from '../ui/Failure.svelte';
	import Skeleton from '../ui/Skeleton.svelte';
	import Segments from '../ui/Segments.svelte';
	import { getToasts } from '../ui/toast.svelte.js';
	import LimitsForm from './LimitsForm.svelte';

	const PLACES = [
		{ value: UploadMode.AUTO, label: 'Auto' },
		{ value: UploadMode.R2, label: 'R2' },
		{ value: UploadMode.RUSTFS, label: 'RustFS' }
	];

	const account = getAccount();
	const toasts = getToasts();
	const screens = getScreens();
	let place = $state(readUploadMode(account.userId));

	const limits = createQuery(() => limitsOptions(account));
	const manages = $derived(limits.data?.canManage === true);
	const settings = createQuery(() => ({ ...storageSettingsOptions(account), enabled: manages }));
	/** Large files go in parts and have their own limit. */
	const largest = $derived(limits.data?.multipart?.enabled ? limits.data.multipart.maxFileBytes : limits.data?.maxUploadBytes);
	const blocked = $derived([limits, settings].find((query) => query.isError && query.data === undefined));

	function choose(mode: UploadMode) {
		place = mode;
		saveUploadMode(account.userId, mode);
		toasts.show('Zapisano');
	}
</script>

<PageHeading name="Ustawienia" />

<div {@attach screens.show({ path: ['settings'] })}>
	<section class="pt-5 desk:px-2.5 desk:pt-2" aria-labelledby="miejsce">
		<h2 id="miejsce" class="text-[1.0625rem] font-semibold">Gdzie zapisywać nowe pliki</h2>
		<p class="mt-1 mb-4 max-w-[62ch] leading-normal text-muted">Wybór dotyczy tego konta w tej przeglądarce.</p>
		<Segments label="Gdzie zapisywać nowe pliki" options={PLACES} value={place} onchange={choose} />
		{#if limits.data && !manages && largest !== undefined}
			<p class="mt-4 text-muted">Największy plik: {formatSize(largest)}</p>
		{/if}
	</section>

	{#if blocked}
		<Failure error={blocked.error} busy={blocked.isFetching} retry={() => void blocked.refetch()} />
	{:else if manages}
		<section class="pt-9 desk:px-2.5 desk:pt-11" aria-labelledby="limity">
			<h2 id="limity" class="text-[1.0625rem] font-semibold">Limity magazynu</h2>
			<p class="mt-1 mb-4 max-w-[62ch] leading-normal text-muted">Niższy limit nie usuwa plików, które już są w chmurze.</p>
			{#if settings.data}
				<LimitsForm settings={settings.data} />
			{:else}
				<Skeleton label="Wczytuję limity…" class="grid max-w-[900px] gap-x-5 gap-y-6 desk:grid-cols-3">
					{#each { length: 3 }}<div class="h-[100px] rounded-2xl bg-fill"></div>{/each}
				</Skeleton>
			{/if}
		</section>
	{/if}
</div>
