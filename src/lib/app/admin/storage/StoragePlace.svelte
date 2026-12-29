<script lang="ts">
	import { onMount } from 'svelte';
	import { createQuery } from '@tanstack/svelte-query';
	import { UploadMode } from '#lib/gen/unisourcecfl/upload/v1/upload_pb.js';
	import { homeNetwork } from '#lib/home-network.js';
	import { getAccount } from '../../auth/session.svelte.js';
	import { directUploadOptions } from '../../data/settings.js';
	import { readUploadMode, saveUploadMode } from '../../data/upload-mode.js';
	import Button from '../../ui/Button.svelte';
	import Segments from '../../ui/Segments.svelte';
	import { getToasts } from '../../ui/toast.svelte.js';

	const account = getAccount();
	const toasts = getToasts();
	const direct = createQuery(() => directUploadOptions(account));
	let place = $state(readUploadMode(account.userId));
	/** Known to be off; a failed check does not take the choice away. */
	const serverOff = $derived(!direct.isError && direct.data?.available === false);
	const places = $derived([
		{ value: UploadMode.AUTO, label: 'Auto' },
		{ value: UploadMode.R2, label: 'R2' },
		{ value: UploadMode.RUSTFS, label: 'Direct', disabled: serverOff }
	]);

	function choose(mode: UploadMode) {
		place = mode;
		saveUploadMode(account.userId, mode);
		toasts.show('Zapisano');
		if (mode === UploadMode.RUSTFS) void connect();
	}

	/** The way to the server in the home network, when it has one. */
	const route = $derived(direct.data?.homeNetwork);
	let home = $state<'checking' | 'yes' | 'no'>();
	onMount(async () => {
		home = (await homeNetwork.check()) ? 'yes' : 'no';
	});
	/** Only after a click: the browser may ask for consent. */
	async function connect() {
		if (!route || home === 'yes') return;
		home = 'checking';
		home = (await homeNetwork.connect(route)) ? 'yes' : 'no';
	}
</script>

<section class="pt-10 desk:px-2.5" aria-labelledby="miejsce">
	<h2 id="miejsce" class="text-[1.0625rem] font-semibold">Gdzie zapisywać nowe pliki</h2>
	<p class="mt-1 mb-4 max-w-[62ch] leading-normal text-muted">
		Wybór dotyczy Twojego konta w tej przeglądarce. Pliki innych osób trafiają tam, gdzie wskaże Auto. Direct wysyła prosto na
		Twój serwer (RustFS), z pominięciem R2.
	</p>
	<Segments label="Gdzie zapisywać nowe pliki" options={places} value={place} onchange={choose} />
	<div role="status" class="max-w-[62ch] leading-normal text-muted">
		{#if serverOff}
			<p class="mt-3">Serwer jest nieosiągalny, więc Direct jest teraz niedostępny.</p>
			{#if place === UploadMode.RUSTFS}
				<p class="mt-1">Nowe pliki nie zostaną wysłane, dopóki serwer nie wróci albo nie wybierzesz Auto lub R2.</p>
			{/if}
		{:else if place === UploadMode.RUSTFS && route}
			<p class="mt-3">
				{#if home === 'yes'}
					Jesteś w sieci domowej, więc pliki idą prosto na serwer, bez tunelu.
				{:else if home === 'no'}
					Pliki idą na serwer przez internet.
				{:else if home === 'checking'}
					Sprawdzam sieć domową. Jeśli przeglądarka zapyta o dostęp do sieci lokalnej, zezwól.
				{/if}
			</p>
		{/if}
	</div>
	{#if !serverOff && place === UploadMode.RUSTFS && route && home === 'no'}
		<Button class="mt-3" onclick={connect}>Sprawdź sieć domową</Button>
	{/if}
</section>
