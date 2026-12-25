<script lang="ts">
	import { createQuery } from '@tanstack/svelte-query';
	import { UploadMode } from '#lib/gen/unisourcecfl/upload/v1/upload_pb.js';
	import { getAccount } from '../../auth/session.svelte.js';
	import { directUploadOptions } from '../../data/settings.js';
	import { readUploadMode, saveUploadMode } from '../../data/upload-mode.js';
	import Segments from '../../ui/Segments.svelte';
	import { getToasts } from '../../ui/toast.svelte.js';

	const account = getAccount();
	const toasts = getToasts();
	const direct = createQuery(() => directUploadOptions(account));
	let place = $state(readUploadMode(account.userId));
	/** Known to be off; a failed check does not take the choice away. */
	const serverOff = $derived(!direct.isError && direct.data === false);
	const places = $derived([
		{ value: UploadMode.AUTO, label: 'Auto' },
		{ value: UploadMode.R2, label: 'R2' },
		{ value: UploadMode.RUSTFS, label: 'Direct', disabled: serverOff }
	]);

	function choose(mode: UploadMode) {
		place = mode;
		saveUploadMode(account.userId, mode);
		toasts.show('Zapisano');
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
		{/if}
	</div>
</section>
