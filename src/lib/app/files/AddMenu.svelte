<script lang="ts">
	import { onMount } from 'svelte';
	import { createQuery } from '@tanstack/svelte-query';
	import { Plus } from 'phosphor-svelte';
	import { getAccount } from '../auth/session.svelte.js';
	import { limitsOptions } from '../data/settings.js';
	import { getTransfers } from '../data/transfers.svelte.js';
	import { getChanges, type Target } from '../data/changes.svelte.js';
	import { cardText } from '../shell/transfer-text.js';
	import DirectBadge from '../ui/DirectBadge.svelte';
	import { desk } from '../ui/desk.js';
	import Leaving from '../ui/Leaving.svelte';
	import Menu from '../ui/Menu.svelte';
	import NameDialog from './NameDialog.svelte';

	/** The open folder, which gets what is added. */
	let { target }: { target: Target } = $props();

	const changes = getChanges();
	const transfers = getTransfers();
	const account = getAccount();
	const limits = createQuery(() => limitsOptions(account));
	const directReady = $derived(transfers.directReady(limits.data?.canManage));
	/** On the phone the card of files being sent takes the place of the badge. */
	const badgeFits = $derived(desk.current || !cardText(transfers));
	onMount(() => transfers.lookForHome());
	let input: HTMLInputElement;
	/** The folder open when the file chooser was; the person can move on before choosing. */
	let uploadTarget: Target;
	/** A repeated attempt with the same name keeps its id, so it never makes a second folder. */
	let attempt = $state.raw<{ target: Target; name: string; id: string } | null>(null);

	function createFolder(name: string) {
		const { target } = attempt!;
		if (attempt!.name !== name) attempt = { target, name, id: crypto.randomUUID() };
		return changes.createFolder(target.spaceId, target.folderId, name, attempt!.id);
	}

	const items = [
		{
			id: 'upload',
			label: 'Prześlij pliki',
			run: () => {
				uploadTarget = target;
				input.click();
			}
		},
		{ id: 'folder', label: 'Nowy folder', run: () => (attempt = { target, name: '', id: '' }) }
	];
</script>

<svelte:document onvisibilitychange={() => document.visibilityState === 'visible' && transfers.lookForHome()} />

{#if directReady && badgeFits}
	<DirectBadge
		ready
		class={desk.current ? 'bg-selection' : 'pointer-events-none absolute right-0 bottom-full mb-2 glass'}
	/>
{/if}
<Menu
	label="Dodaj"
	{items}
	side={desk.current ? 'bottom' : 'top'}
	class="h-[60px] w-[60px] justify-center rounded-[22px] bg-solid font-semibold text-on-solid shadow-pop desk:h-10 desk:w-auto desk:gap-2 desk:rounded-xl desk:px-4 desk:shadow-none"
>
	{#snippet trigger()}
		<!-- Turns into a cross while the menu is open. -->
		<Plus
			size={desk.current ? 15 : 23}
			weight="bold"
			class="transition-[rotate] duration-(--t-base) ease-(--ease) in-data-[state=open]:rotate-45"
			aria-hidden="true"
		/>
		<span class="hidden desk:inline">Dodaj</span>
	{/snippet}
</Menu>

<input
	bind:this={input}
	type="file"
	multiple
	hidden
	aria-label="Pliki do przesłania"
	onchange={() => {
		const files = [...(input.files ?? [])];
		input.value = '';
		void transfers.add(files, uploadTarget);
	}}
/>

<Leaving value={attempt && true}>
	<NameDialog title="Nowy folder" action="Utwórz" run={createFolder} onclose={() => (attempt = null)} />
</Leaving>
