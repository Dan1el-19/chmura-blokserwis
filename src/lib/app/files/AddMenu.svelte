<script lang="ts">
	import { Plus } from 'phosphor-svelte';
	import { getChanges } from '../data/changes.svelte.js';
	import { desk } from '../ui/desk.js';
	import Menu from '../ui/Menu.svelte';
	import NameDialog from './NameDialog.svelte';

	/** The open folder, which gets what is added. */
	let { spaceId, folderId }: { spaceId: string; folderId: string } = $props();

	const changes = getChanges();
	/** A repeated attempt with the same name keeps its id, so it never makes a second folder. */
	let attempt = $state.raw<{ spaceId: string; folderId: string; name: string; id: string } | null>(null);

	function createFolder(name: string) {
		const { spaceId, folderId } = attempt!;
		if (attempt!.name !== name) attempt = { spaceId, folderId, name, id: crypto.randomUUID() };
		return changes.createFolder(spaceId, folderId, name, attempt!.id);
	}

	const items = [
		{ id: 'folder', label: 'Nowy folder', run: () => (attempt = { spaceId, folderId, name: '', id: '' }) }
	];
</script>

<Menu
	label="Dodaj"
	{items}
	side={desk.current ? 'bottom' : 'top'}
	class="h-[60px] w-[60px] justify-center rounded-[22px] bg-solid font-semibold text-on-solid shadow-pop desk:h-10 desk:w-auto desk:gap-2 desk:rounded-xl desk:px-4 desk:shadow-none"
>
	{#snippet trigger()}
		<Plus size={desk.current ? 15 : 23} weight="bold" aria-hidden="true" />
		<span class="hidden desk:inline">Dodaj</span>
	{/snippet}
</Menu>

{#if attempt}
	<NameDialog title="Nowy folder" action="Utwórz" run={createFolder} onclose={() => (attempt = null)} />
{/if}
