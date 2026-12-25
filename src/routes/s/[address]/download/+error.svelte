<script lang="ts">
	import { page } from '$app/state';
	import { shareHref } from '#lib/app/client/address.js';
	import ClientFrame from '#lib/app/client/ClientFrame.svelte';
	import ClosedPicture from '#lib/app/client/ClosedPicture.svelte';

	/** What the client sees instead of the download. */
	const REASONS: Record<number, { title: string; text: string }> = {
		404: { title: 'Tego pliku nie można już pobrać', text: 'Poproś o nowy link osobę, która Ci go wysłała.' },
		409: { title: 'To pobieranie wygasło', text: 'Wróć i pobierz plik jeszcze raz.' },
		410: { title: 'Limit pobrań został wyczerpany', text: 'Poproś o nowy link osobę, która Ci go wysłała.' }
	};
	const SERVER_OFF = { title: 'Serwer jest teraz wyłączony', text: 'Plik pobierzesz, gdy serwer znów będzie działał. Spróbuj później.' };
	const FAILURE = { title: 'Nie udało się pobrać pliku', text: 'Wróć i spróbuj jeszcze raz za chwilę.' };

	const reason = $derived(page.error?.message === 'SERVER_OFF' ? SERVER_OFF : (REASONS[page.status] ?? FAILURE));
	/** Only files of a shared folder have a number here. */
	const back = $derived({
		name: page.url.searchParams.has('file') ? 'Wróć do folderu' : 'Wróć do pliku',
		href: shareHref(page.params.address!)
	});
</script>

{#snippet picture()}<ClosedPicture kind="link" />{/snippet}

<ClientFrame title={reason.title} {picture} {back}>
	{#snippet about()}
		<p class="pt-2.5 pb-8 text-base leading-normal text-muted">{reason.text}</p>
	{/snippet}
	<div class="hidden grow place-items-center desk:grid">{@render picture()}</div>
</ClientFrame>
