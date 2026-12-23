<script lang="ts">
	import { Check } from 'phosphor-svelte';
	import type { Snippet } from 'svelte';
	import type { ClassValue } from 'svelte/elements';

	type Props = {
		name: string;
		selected: boolean;
		onselect: (range: boolean) => void;
		/** A click anywhere in the row, which has to be the nearest positioned element, also selects. */
		wide?: boolean;
		/** Replaces the size. */
		class?: ClassValue;
		/** The icon of the row. */
		children: Snippet;
	};
	let { name, selected, onselect, wide = false, class: size = 'h-[60px] desk:h-11 desk:w-[45px]', children }: Props = $props();
</script>

<!-- The icon turns into a checkbox under the pointer, with the keyboard and once selected. -->
<label
	class={[
		'grid shrink-0 cursor-pointer place-items-center select-none',
		size,
		wide ? 'w-[46px] after:absolute after:inset-0' : 'relative z-10'
	]}
>
	<input
		type="checkbox"
		checked={selected}
		aria-label="Zaznacz: {name}"
		onclick={(event) => onselect(event.shiftKey)}
		class="peer absolute size-6 cursor-pointer appearance-none rounded-[7px] border-[1.5px] border-muted opacity-0 transition-[scale] duration-(--t-base) ease-(--ease) not-checked:scale-90 checked:border-accent checked:bg-accent checked:opacity-100 focus-visible:opacity-100 desk:size-[18px] desk:rounded-[5px] desk:group-hover:opacity-100"
	/>
	<Check
		weight="bold"
		class="pointer-events-none invisible absolute size-[15px] scale-50 text-on-accent transition-[scale] duration-(--t-base) ease-(--ease) peer-checked:visible peer-checked:scale-100 desk:size-3"
		aria-hidden="true"
	/>
	<span class="peer-checked:invisible peer-focus-visible:invisible desk:group-hover:invisible">{@render children()}</span>
</label>
