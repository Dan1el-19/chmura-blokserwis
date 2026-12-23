<script lang="ts">
	import { Plus, X } from 'phosphor-svelte';
	import { tick } from 'svelte';
	import type { QuoteDraftSession } from '#lib/quotes/draft-session.svelte.js';
	import { formatQuoteLineValue } from '#lib/quotes/ui.js';
	import Button from '../ui/Button.svelte';
	import { bareField } from '../ui/field.js';
	import Total from './Total.svelte';

	let { session }: { session: QuoteDraftSession } = $props();

	let list: HTMLUListElement;
	/** Lines whose empty description was opened. */
	let described = $state.raw<object[]>([]);
	const changed = () => session.linesChanged();
	const field = (index: number, name: string) =>
		list.children[index]?.querySelector<HTMLElement>(`[data-field=${name}]`)?.focus();

	async function add() {
		session.addLine();
		await tick();
		field(session.lines.length - 1, 'name');
	}

	async function remove(index: number) {
		session.removeLine(index);
		await tick();
		field(Math.min(index, session.lines.length - 1), 'name');
	}

	async function describe(line: object, index: number) {
		described = [...described, line];
		await tick();
		field(index, 'description');
	}
</script>

<div aria-hidden="true" class="hidden h-[38px] items-center gap-4 border-b border-line text-sm text-muted desk:flex">
	<span class="grow">Nazwa</span>
	<span class="w-[76px] text-center">Ilość</span>
	<span class="w-[130px] text-right">Cena brutto</span>
	<span class="w-[130px] text-right">Wartość</span>
	<span class="w-9"></span>
</div>
<ul bind:this={list} aria-label="Pozycje" class="tabular-nums">
	{#each session.lines as line, index (line)}
		{const number = $derived(index + 1)}
		{const row = $derived(session.reviewing ? session.sourceRows[index] : undefined)}
		{const open = $derived(Boolean(line.description) || described.includes(line))}
		<li
			class="grid grid-cols-[62px_minmax(0,1fr)_auto_44px] items-center gap-2 border-b border-line py-3 desk:grid-cols-[minmax(0,1fr)_76px_130px_130px_36px] desk:gap-x-4 desk:gap-y-1.5 desk:py-2"
		>
			<input
				data-field="name"
				aria-label="Nazwa pozycji {number}"
				placeholder="Nazwa pozycji"
				bind:value={line.name}
				oninput={changed}
				class={[bareField, 'col-span-full h-11 px-3.5 placeholder:text-muted desk:col-span-1']}
			/>
			<input
				aria-label="Ilość pozycji {number}"
				inputmode="decimal"
				bind:value={line.quantity}
				oninput={changed}
				class={[bareField, 'h-11 px-1.5 text-center']}
			/>
			<input
				aria-label="Cena brutto pozycji {number}"
				inputmode="decimal"
				bind:value={line.unitPrice}
				oninput={changed}
				class={[bareField, 'h-11 px-3.5 text-right']}
			/>
			<span class="pl-1.5 text-right font-medium whitespace-nowrap">{formatQuoteLineValue(line.quantity, line.unitPrice)}</span>
			<button
				type="button"
				aria-label="Usuń pozycję {number}"
				onclick={() => remove(index)}
				class="grid h-11 cursor-pointer place-items-center rounded-[14px] text-muted hover:bg-fill desk:h-9 desk:rounded-[10px]"
			>
				<X size={15} weight="bold" aria-hidden="true" />
			</button>
			<div class="col-span-full desk:col-span-1">
				{#if open}
					<textarea
						data-field="description"
						aria-label="Opis pozycji {number}"
						placeholder="Opis pozycji"
						rows="1"
						bind:value={line.description}
						oninput={changed}
						class={[bareField, 'field-sizing-content min-h-11 resize-none px-3.5 py-2.5 leading-[1.45] placeholder:text-muted']}
					></textarea>
				{:else}
					<button
						type="button"
						aria-label="Dodaj opis pozycji {number}"
						onclick={() => describe(line, index)}
						class="-my-1.5 h-11 cursor-pointer rounded-lg px-1 text-sm text-muted hover:text-ink desk:my-0 desk:h-7"
					>
						Dodaj opis
					</button>
				{/if}
				{#if row}<span class="px-1 text-sm text-muted">Wiersz {row} w arkuszu</span>{/if}
			</div>
		</li>
	{/each}
</ul>
<Button class="mt-3.5 desk:h-11" onclick={add}><Plus size={14} weight="bold" aria-hidden="true" />Dodaj pozycję</Button>
<div class="desk:-mx-2.5"><Total lines={session.lines} /></div>
