<script lang="ts">
	import type { QuoteDraftSession } from '#lib/quotes/draft-session.svelte.js';
	import Button from '../ui/Button.svelte';
	import { bareField } from '../ui/field.js';

	/** Says where the lines are when the sheet was not understood. */
	let { session }: { session: QuoteDraftSession } = $props();

	const mapping = $derived(session.mapping);
	const formula = $derived(session.imported?.errorCode === 'unsupported_input_formula');
	const changed = () => session.forget('remap');
</script>

{#snippet number(label: string, key: 'firstRow' | 'lastRow' | 'nameColumn' | 'quantityColumn' | 'priceColumn')}
	<label class="flex flex-col gap-[7px] text-sm text-muted">
		{label}
		<input
			type="number"
			min="1"
			inputmode="numeric"
			required
			bind:value={mapping[key]}
			oninput={changed}
			class={[bareField, 'h-11 px-3.5']}
		/>
	</label>
{/snippet}

<form
	aria-labelledby="kolumny"
	class="pt-7"
	onsubmit={(event) => {
		event.preventDefault();
		void session.remap();
	}}
>
	<h3 id="kolumny" class="text-[1.0625rem] font-semibold">Wskaż kolumny</h3>
	<p role="status" class="pt-1 pb-4 leading-normal text-muted">
		{#if formula}
			Arkusz ma w cenach lub ilościach formułę, której nie da się odczytać. Wpisz tam zwykłą liczbę i wybierz plik jeszcze raz albo wskaż inne kolumny.
		{:else}
			Nie udało się rozpoznać tabeli. Podaj, gdzie są pozycje. Kolumna A to 1, B to 2.
		{/if}
	</p>
	<div class="grid grid-cols-2 gap-4 desk:grid-cols-4">
		<label class="flex flex-col gap-[7px] text-sm text-muted">
			Arkusz
			<input bind:value={mapping.sheet} oninput={changed} required class={[bareField, 'h-11 px-3.5']} />
		</label>
		{@render number('Pierwszy wiersz', 'firstRow')}
		{@render number('Ostatni wiersz', 'lastRow')}
		{@render number('Kolumna nazwy', 'nameColumn')}
		{@render number('Kolumna ilości', 'quantityColumn')}
		{@render number('Kolumna ceny', 'priceColumn')}
		<label class="flex flex-col gap-[7px] text-sm text-muted">
			Komórka sumy
			<input bind:value={mapping.totalCell} oninput={changed} placeholder="Np. E13" class={[bareField, 'h-11 px-3.5 placeholder:text-muted']} />
		</label>
	</div>
	<Button type="submit" variant="solid" class="mt-4 desk:h-11" disabled={session.blocked}>Przelicz</Button>
</form>
