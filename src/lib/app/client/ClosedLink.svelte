<script lang="ts">
	import { refreshAll } from '$app/navigation';
	import Button from '../ui/Button.svelte';
	import ClientFrame from './ClientFrame.svelte';
	import ClosedPicture from './ClosedPicture.svelte';
	import PasswordForm from './PasswordForm.svelte';

	/** What the client sees instead of the files. */
	type Props = {
		address: string;
		state: 'gone' | 'locked' | 'unavailable';
		/** Called once the data is asked for again. */
		onretry?: () => void;
	};
	let { address, state: reason, onretry }: Props = $props();

	const TITLES = {
		gone: 'Ten link już nie działa',
		locked: 'Podaj hasło',
		unavailable: 'Nie udało się otworzyć linku'
	};
	const TEXTS = {
		gone: 'Poproś o nowy osobę, która Ci go wysłała.',
		locked: 'Dostaniesz je od osoby, która wysłała Ci ten link.',
		unavailable: 'Sprawdź połączenie z internetem i spróbuj jeszcze raz.'
	};
	let busy = $state(false);

	async function retry() {
		busy = true;
		try {
			await refreshAll();
			onretry?.();
		} finally {
			busy = false;
		}
	}
</script>

{#snippet picture()}<ClosedPicture kind={reason === 'locked' ? 'lock' : 'link'} />{/snippet}

<ClientFrame title={TITLES[reason]} {picture}>
	{#snippet about()}
		<p class="pt-2.5 text-base leading-normal text-muted">{TEXTS[reason]}</p>
		{#if reason === 'locked'}
			<PasswordForm {address} />
		{:else if reason === 'unavailable'}
			<Button class="mt-6" disabled={busy} onclick={retry}>Spróbuj ponownie</Button>
		{/if}
	{/snippet}
	<div class="hidden grow place-items-center desk:grid">{@render picture()}</div>
</ClientFrame>
