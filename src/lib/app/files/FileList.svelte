<script lang="ts">
	import { EntryKind, type Entry } from '#lib/gen/unisourcecfl/catalog/v1/catalog_pb.js';
	import FileRow from './FileRow.svelte';

	let { entries, hrefFor }: { entries: Entry[]; hrefFor: (folder: Entry) => string } = $props();

	const now = new Date();
	const groups = $derived(
		[
			{ title: 'Foldery', entries: entries.filter((entry) => entry.kind === EntryKind.FOLDER) },
			{ title: 'Pliki', entries: entries.filter((entry) => entry.kind !== EntryKind.FOLDER) }
		].filter((group) => group.entries.length)
	);
</script>

<table
	class="-mx-2.5 w-[calc(100%+20px)] table-fixed border-separate border-spacing-0 tabular-nums desk:mx-0 desk:w-full"
>
	<colgroup>
		<col class="w-[46px] desk:w-14" />
		<col />
		<col class="w-0 desk:w-[13%]" />
		<col class="w-0 desk:w-[13%]" />
	</colgroup>
	<thead class="hidden text-sm text-muted desk:table-header-group">
		<tr class="[&>*]:h-8 [&>*]:border-b [&>*]:border-line [&>*]:font-medium">
			<td></td>
			<th scope="col" class="text-left">Nazwa</th>
			<th scope="col" class="px-2.5 text-left">Rozmiar</th>
			<th scope="col" class="px-2.5 text-right">Zmieniono</th>
		</tr>
	</thead>
	{#each groups as group (group.title)}
		<tbody>
			<tr>
				<th
					colspan="4"
					scope="rowgroup"
					class="h-10 px-2.5 text-left desk:h-[50px] desk:border-b desk:border-line desk:pb-[9px] desk:align-bottom"
				>
					<h2 class="text-sm font-semibold">{group.title}</h2>
				</th>
			</tr>
			{#each group.entries as entry (entry.id)}
				<FileRow {entry} {now} href={entry.kind === EntryKind.FOLDER ? hrefFor(entry) : undefined} />
			{/each}
		</tbody>
	{/each}
</table>
