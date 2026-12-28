<script lang="ts">
	import { Code, ConnectError } from '@connectrpc/connect';
	import { needsOrganization, needsReverification } from '#lib/admin-request.js';
	import { storageErrorMessage } from '#lib/storage-error.js';
	import ReverificationDialog from '../../auth/ReverificationDialog.svelte';
	import { exportBuildings, type ExportFormat } from '../../data/building-export.js';
	import OrganizationChoice from '../../quotes/OrganizationChoice.svelte';
	import Button from '../../ui/Button.svelte';
	import Leaving from '../../ui/Leaving.svelte';
	import { getToasts } from '../../ui/toast.svelte.js';

	const toasts = getToasts();

	let running = $state<ExportFormat>();
	let error = $state('');
	/** What stopped the download; after it is done the download goes on by itself. */
	let waiting = $state.raw<{ format: ExportFormat; for: 'organization' | 'reverification' }>();

	async function run(format: ExportFormat) {
		if (running) return;
		running = format;
		error = '';
		waiting = undefined;
		try {
			const unreadable = await exportBuildings(format);
			toasts.show('Pobrano plik z kodami');
			if (unreadable) error = `Nie udało się odczytać kodów. Liczba budynków: ${unreadable}. W pliku są oznaczone.`;
		} catch (cause) {
			if (needsReverification(cause)) waiting = { format, for: 'reverification' };
			else if (needsOrganization(cause)) waiting = { format, for: 'organization' };
			else error = describe(cause);
		} finally {
			running = undefined;
		}
	}

	function describe(cause: unknown): string {
		if (cause instanceof ConnectError) {
			if (cause.code === Code.ResourceExhausted) return 'Za dużo pobrań. Spróbuj ponownie za kilkanaście minut.';
			if (cause.code === Code.PermissionDenied) return 'Serwer nie rozpoznaje tego konta jako administratora.';
		}
		return storageErrorMessage(cause);
	}
</script>

{#if waiting?.for === 'organization'}
	{const { format } = $derived(waiting)}
	<OrganizationChoice
		retry={() => run(format)}
		reason="Te dane pobierze tylko administrator organizacji. Wybierz swoją."
		none="To konto nie należy do organizacji, której dotyczą te dane."
	/>
{:else}
	<section class="pt-5 desk:px-2.5 desk:pt-2" aria-labelledby="budynki">
		<h2 id="budynki" class="text-[1.0625rem] font-semibold">Budynki i kody</h2>
		<p class="mt-1 max-w-[62ch] leading-normal text-muted">
			Jeden plik ze wszystkimi budynkami: nazwa, adres, kody dostępu, notatki i data ostatniej zmiany.
		</p>
		<p class="mt-3 max-w-[62ch] leading-normal">
			Kody w pliku nie są zaszyfrowane i zobaczy je każdy, kto go otworzy. Usuń plik, gdy nie będzie już potrzebny.
		</p>
		{#if error}<p role="alert" class="mt-3 max-w-[62ch] leading-normal text-danger">{error}</p>{/if}
		<div class="mt-5 flex flex-col gap-2 desk:flex-row">
			<Button variant="solid" disabled={!!running} onclick={() => run('xlsx')}>
				{running === 'xlsx' ? 'Pobieram' : 'Pobierz XLSX'}
			</Button>
			<Button variant="outline" disabled={!!running} onclick={() => run('csv')}>
				{running === 'csv' ? 'Pobieram' : 'Pobierz CSV'}
			</Button>
		</div>
		<p class="mt-4 max-w-[62ch] text-sm leading-normal text-muted">
			Do Excela wybierz XLSX. W CSV apostrof przed kodem, np. '0123, pilnuje, żeby arkusz go nie zmienił. Nie należy do kodu.
		</p>
	</section>
{/if}

<Leaving value={waiting?.for === 'reverification' ? waiting : undefined}>
	{#snippet children({ format })}
		<ReverificationDialog
			reason="Plik zawiera kody dostępu, więc serwer chce potwierdzenia z ostatnich 10 minut."
			action="Potwierdź i pobierz"
			onconfirm={() => run(format)}
			onclose={() => (waiting = undefined)}
		/>
	{/snippet}
</Leaving>
