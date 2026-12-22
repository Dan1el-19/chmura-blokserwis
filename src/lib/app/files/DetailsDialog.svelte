<script lang="ts">
	import { timestampDate, type Timestamp } from '@bufbuild/protobuf/wkt';
	import { EntryKind, StorageLocation, type Entry } from '#lib/gen/unisourcecfl/catalog/v1/catalog_pb.js';
	import Button from '../ui/Button.svelte';
	import Dialog from '../ui/Dialog.svelte';
	import { formatSize } from './format.js';

	/** `place` names the folders down to the entry. */
	let { entry, place, onclose }: { entry: Entry; place: string; onclose: () => void } = $props();

	const time = new Intl.DateTimeFormat('pl-PL', { dateStyle: 'long', timeStyle: 'short' });
	const at = (value: Timestamp | undefined) => (value ? time.format(timestampDate(value)) : '');
	const STORES: Partial<Record<StorageLocation, string>> = {
		[StorageLocation.R2]: 'R2',
		[StorageLocation.RUSTFS]: 'RustFS'
	};
	const rows = $derived(
		[
			['Nazwa', entry.name],
			['Folder', place],
			['Rozmiar', formatSize(entry.sizeBytes)],
			['Dodano', at(entry.createdAt)],
			['Zmieniono', at(entry.modifiedAt)],
			['Miejsce przechowywania', entry.kind === EntryKind.FILE ? STORES[entry.storageLocation] : '']
		].filter(([, value]) => value)
	);
</script>

<Dialog bind:open={() => true, (open) => open || onclose()} title="Szczegóły">
	<dl class="flex flex-col gap-3.5">
		{#each rows as [term, value] (term)}
			<div>
				<dt class="text-sm text-muted">{term}</dt>
				<dd class="wrap-anywhere">{value}</dd>
			</div>
		{/each}
	</dl>
	{#snippet footer()}<Button onclick={onclose}>Zamknij</Button>{/snippet}
</Dialog>
