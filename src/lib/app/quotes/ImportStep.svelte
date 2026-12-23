<script lang="ts">
	import type { Snippet } from 'svelte';
	import Button from '../ui/Button.svelte';
	import FileIcon from '../ui/FileIcon.svelte';
	import Spinner from '../ui/Spinner.svelte';

	type Props = {
		/** What is going on with the sheet; empty when a new one can be chosen. */
		busy: string;
		onsheet: (sheet: File) => void;
		onmanual: () => void;
		/** Shown when the sheet needs help. */
		children?: Snippet;
	};
	let { busy, onsheet, onmanual, children }: Props = $props();
</script>

<div class="max-w-[720px] pt-2 desk:pt-0">
	<!-- The field covers the whole area, so a sheet can also be dropped on it. -->
	<label
		class={[
			'relative flex h-[250px] flex-col items-center justify-center gap-1.5 rounded-3xl bg-hover px-4 text-center inset-ring inset-ring-line has-focus-visible:outline-2 has-focus-visible:outline-focus desk:h-[290px]',
			!busy && 'cursor-pointer hover:bg-fill'
		]}
	>
		{#if busy}
			<Spinner />
			<span role="status" class="pt-2 text-lg font-semibold">{busy}</span>
		{:else}
			<span class="pb-2.5"><FileIcon name="arkusz.xlsx" folder={false} size={52} /></span>
			<span class="text-lg font-semibold">Wybierz plik XLSX</span>
			<span class="text-muted">Pozycje, ilości i ceny, maksymalnie 5 MB</span>
		{/if}
		<input
			type="file"
			aria-label="Plik XLSX"
			accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
			disabled={Boolean(busy)}
			class="absolute inset-0 size-full cursor-pointer opacity-0 disabled:hidden"
			onchange={(event) => {
				const input = event.currentTarget;
				const sheet = input.files?.[0];
				// The same file can be chosen again after a correction.
				input.value = '';
				if (sheet) onsheet(sheet);
			}}
		/>
	</label>
	{@render children?.()}
	<div class="flex flex-wrap items-center gap-3.5 pt-5">
		<span class="min-w-[200px] grow basis-0 text-muted">Nie masz arkusza? Zacznij od pustego formularza.</span>
		<Button class="desk:h-11" disabled={Boolean(busy)} onclick={onmanual}>Wprowadź dane ręcznie</Button>
	</div>
</div>
