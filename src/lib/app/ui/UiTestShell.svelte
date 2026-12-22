<script lang="ts">
	import '../app.css';
	import Button from './Button.svelte';
	import Dialog from './Dialog.svelte';
	import Field from './Field.svelte';
	import Menu from './Menu.svelte';

	let { run }: { run: (id: string) => void } = $props();
	let open = $state(false);
	let email = $state('');
</script>

<Menu
	label="Akcje pliku"
	items={[
		{ id: 'open', label: 'Otwórz', run: () => run('open') },
		{ id: 'rename', label: 'Zmień nazwę', run: () => run('rename') },
		{ id: 'delete', label: 'Usuń', danger: true, run: () => run('delete') }
	]}
>
	{#snippet trigger()}…{/snippet}
</Menu>

<Button onclick={() => (open = true)}>Pokaż okno</Button>
<Dialog bind:open title="Nowy folder">
	<Field label="E-mail" bind:value={email} />
	{#snippet footer()}<Button variant="accent" onclick={() => (open = false)}>Gotowe</Button>{/snippet}
</Dialog>
