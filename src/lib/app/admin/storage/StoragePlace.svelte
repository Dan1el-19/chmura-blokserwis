<script lang="ts">
	import { UploadMode } from '#lib/gen/unisourcecfl/upload/v1/upload_pb.js';
	import { getAccount } from '../../auth/session.svelte.js';
	import { readUploadMode, saveUploadMode } from '../../data/upload-mode.js';
	import Segments from '../../ui/Segments.svelte';
	import { getToasts } from '../../ui/toast.svelte.js';

	const PLACES = [
		{ value: UploadMode.AUTO, label: 'Auto' },
		{ value: UploadMode.R2, label: 'R2' },
		{ value: UploadMode.RUSTFS, label: 'RustFS' }
	];

	const account = getAccount();
	const toasts = getToasts();
	let place = $state(readUploadMode(account.userId));

	function choose(mode: UploadMode) {
		place = mode;
		saveUploadMode(account.userId, mode);
		toasts.show('Zapisano');
	}
</script>

<section class="pt-10 desk:px-2.5" aria-labelledby="miejsce">
	<h2 id="miejsce" class="text-[1.0625rem] font-semibold">Gdzie zapisywać nowe pliki</h2>
	<p class="mt-1 mb-4 max-w-[62ch] leading-normal text-muted">
		Wybór dotyczy Twojego konta w tej przeglądarce. Pliki innych osób trafiają tam, gdzie wskaże Auto.
	</p>
	<Segments label="Gdzie zapisywać nowe pliki" options={PLACES} value={place} onchange={choose} />
</section>
