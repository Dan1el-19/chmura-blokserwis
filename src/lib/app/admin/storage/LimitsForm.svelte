<script lang="ts">
	import { create } from '@bufbuild/protobuf';
	import { Code, ConnectError } from '@connectrpc/connect';
	import { useQueryClient } from '@tanstack/svelte-query';
	import { storageSettings } from '#lib/api.js';
	import { UpdateStorageSettingsRequestSchema, type StorageSettings } from '#lib/gen/unisourcecfl/storage/v1/storage_pb.js';
	import { storageErrorMessage } from '#lib/storage-error.js';
	import { getAccount } from '../../auth/session.svelte.js';
	import { keys } from '../../data/keys.js';
	import { storageSettingsOptions } from '../../data/settings.js';
	import { formatSize } from '../../files/format.js';
	import Button from '../../ui/Button.svelte';
	import Field from '../../ui/Field.svelte';
	import { getToasts } from '../../ui/toast.svelte.js';
	import { getLimitsDraft, highest, parseLimit, shown, UNITS, type LimitField } from './limits.svelte.js';

	let { settings }: { settings: StorageSettings } = $props();

	const client = useQueryClient();
	const account = getAccount();
	const toasts = getToasts();
	const draft = getLimitsDraft();
	const number = new Intl.NumberFormat('pl-PL', { useGrouping: 'always' });

	let busy = $state(false);
	let error = $state('');

	const FIELDS: { field: LimitField; label: string }[] = [
		{ field: 'r2LimitBytes', label: 'Limit R2 (GB)' },
		{ field: 'rustfsLimitBytes', label: 'Limit RustFS (GB)' },
		{ field: 'maxUploadBytes', label: 'Największy plik (MB)' }
	];

	const fields = $derived(
		FIELDS.map(({ field, label }) => {
			const text = draft.texts[field] ?? shown(settings, field);
			const bytes = parseLimit(settings, field, text);
			const unit = UNITS[field];
			const top = `${number.format(Number(highest(settings, field)) / (unit === 'GB' ? 1e9 : 1e6))} ${unit}`;
			const used =
				field === 'r2LimitBytes' ? settings.r2UsedBytes : field === 'rustfsLimitBytes' ? settings.rustfsUsedBytes : undefined;
			return { field, label, text, bytes, used, top };
		})
	);
	const invalid = $derived(fields.some(({ bytes }) => bytes === null));
	const changed = $derived(fields.some(({ field, bytes }) => bytes !== settings[field]));
	const tooLow = $derived(fields.some(({ bytes, used }) => bytes !== null && used !== undefined && bytes < used));

	const share = (used: bigint, limit: bigint) => (limit > 0n ? Math.min(100, (Number(used) / Number(limit)) * 100) : used ? 100 : 0);

	async function onsubmit(event: SubmitEvent) {
		event.preventDefault();
		if (busy || invalid || !changed) return;
		busy = true;
		error = '';
		const values = Object.fromEntries(fields.map(({ field, bytes }) => [field, bytes!])) as Record<LimitField, bigint>;
		try {
			const { settings: saved } = await storageSettings.updateStorageSettings(
				create(UpdateStorageSettingsRequestSchema, { ...values, expectedRevision: draft.revisionOf(settings) })
			);
			if (saved) client.setQueryData(storageSettingsOptions(account).queryKey, saved);
			draft.clear();
			toasts.show('Zapisano ustawienia');
			void client.invalidateQueries({ queryKey: keys.limits(account) });
		} catch (cause) {
			if (cause instanceof ConnectError && cause.code === Code.Aborted) {
				await client.invalidateQueries({ queryKey: keys.storageSettings(account) });
				draft.clear();
				error = 'Ktoś zmienił limity w międzyczasie. Widzisz aktualne wartości; sprawdź je przed zapisaniem.';
			} else error = storageErrorMessage(cause);
		} finally {
			busy = false;
		}
	}
</script>

<form {onsubmit}>
	<div class="grid max-w-[900px] items-start gap-x-5 gap-y-6 desk:grid-cols-3">
		{#each fields as { field, label, text, bytes, used, top } (field)}
			<Field
				{label}
				size="compact"
				inputmode="decimal"
				autocomplete="off"
				error={bytes === null ? `Wpisz liczbę od 0 do ${top.replace(/ [A-Z]+$/, '')}.` : undefined}
				note={used === undefined ? `Najwięcej ${top}` : `Zajęte ${formatSize(used)}`}
				bind:value={() => text, (value) => draft.set(settings, field, value)}
			>
				{#if used !== undefined}
					<div class="mt-[5px] h-1.5 overflow-hidden rounded-full bg-fill" aria-hidden="true">
						<div class="h-full rounded-full bg-accent" style:width="{share(used, bytes ?? settings[field])}%"></div>
					</div>
				{/if}
			</Field>
		{/each}
	</div>
	{#if tooLow}
		<p role="status" class="mt-5 max-w-[62ch]">Limit jest niższy niż zajęte miejsce. Pliki zostaną, ale nowych nie da się tam zapisać.</p>
	{/if}
	{#if error}<p role="alert" class="mt-5 max-w-[62ch] text-danger">{error}</p>{/if}
	<Button
		type="submit"
		variant="solid"
		class="mt-6 h-[50px]! w-full rounded-[18px]! desk:h-[42px]! desk:w-auto desk:rounded-[13px]! desk:px-[22px]"
		disabled={busy || invalid || !changed}
	>
		Zapisz limity
	</Button>
</form>
