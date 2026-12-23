<script lang="ts">
	import { create } from '@bufbuild/protobuf';
	import { ArrowDown, ArrowUp, Plus, X } from 'phosphor-svelte';
	import { QuoteScopeSectionSchema } from '#lib/gen/unisource/v2/quotes_pb.js';
	import type { QuoteDraftSession } from '#lib/quotes/draft-session.svelte.js';
	import Button from '../ui/Button.svelte';
	import { bareField } from '../ui/field.js';

	let { session }: { session: QuoteDraftSession } = $props();

	const MOST = 30;
	const sections = $derived(session.draft!.scopeSections);
	const changed = () => session.changed();

	function move(index: number, by: 1 | -1) {
		const [section] = sections.splice(index, 1);
		sections.splice(index + by, 0, section);
		changed();
	}

	function remove(index: number) {
		sections.splice(index, 1);
		changed();
	}

	function add() {
		sections.push(create(QuoteScopeSectionSchema));
		changed();
	}

	const tool =
		'grid size-11 cursor-pointer place-items-center rounded-[14px] text-muted hover:bg-fill disabled:cursor-default disabled:opacity-40 disabled:hover:bg-transparent desk:size-9 desk:rounded-[10px]';
</script>

<ul aria-label="Części opisu">
	{#each sections as section, index (section)}
		{const number = $derived(index + 1)}
		<li class="grid gap-2 pb-[18px]">
			<div class="flex items-center gap-1">
				<input
					aria-label="Nagłówek części {number}"
					placeholder="Nagłówek"
					bind:value={section.heading}
					oninput={changed}
					class={[bareField, 'mr-1 h-11 grow px-3.5 font-semibold placeholder:font-normal placeholder:text-muted']}
				/>
				<button type="button" aria-label="Przenieś część {number} w górę" disabled={index === 0} onclick={() => move(index, -1)} class={tool}>
					<ArrowUp size={15} weight="bold" aria-hidden="true" />
				</button>
				<button type="button" aria-label="Przenieś część {number} w dół" disabled={number === sections.length} onclick={() => move(index, 1)} class={tool}>
					<ArrowDown size={15} weight="bold" aria-hidden="true" />
				</button>
				<button type="button" aria-label="Usuń część {number}" onclick={() => remove(index)} class={tool}>
					<X size={15} weight="bold" aria-hidden="true" />
				</button>
			</div>
			<textarea
				aria-label="Treść części {number}"
				placeholder="Treść"
				rows="3"
				bind:value={section.body}
				oninput={changed}
				class={[bareField, 'field-sizing-content min-h-[88px] resize-none px-3.5 py-[11px] leading-[1.45] placeholder:text-muted']}
			></textarea>
		</li>
	{/each}
</ul>
<Button class="desk:h-11" disabled={sections.length >= MOST} onclick={add}>
	<Plus size={14} weight="bold" aria-hidden="true" />Dodaj część
</Button>
