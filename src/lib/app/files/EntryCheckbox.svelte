<script lang="ts">
	import type { ComponentProps } from 'svelte';
	import { EntryKind, type Entry } from '#lib/gen/unisourcecfl/catalog/v1/catalog_pb.js';
	import FileIcon from '../ui/FileIcon.svelte';
	import RowCheckbox from './RowCheckbox.svelte';

	type Props = { entry: Entry } & Pick<ComponentProps<typeof RowCheckbox>, 'selected' | 'onselect' | 'wide'>;
	let { entry, ...rest }: Props = $props();

	const folder = $derived(entry.kind === EntryKind.FOLDER);
</script>

<RowCheckbox name={entry.name} {...rest}>
	<span class="desk:hidden"><FileIcon name={entry.name} {folder} size={28} /></span>
	<span class="hidden desk:block"><FileIcon name={entry.name} {folder} /></span>
</RowCheckbox>
