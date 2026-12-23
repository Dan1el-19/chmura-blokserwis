<script lang="ts">
	import { DotsThree } from 'phosphor-svelte';
	import type { ComponentProps } from 'svelte';
	import type { ClassValue } from 'svelte/elements';
	import Menu from './Menu.svelte';

	/** The „⋯” of one row. It lies above the link that covers the row. */
	type Props = { name: string; items: ComponentProps<typeof Menu>['items']; class?: ClassValue };
	let { name, items, class: className }: Props = $props();
</script>

<Menu
	label="Działania: {name}"
	{items}
	class={['relative z-10 shrink-0 justify-center text-muted hover:bg-fill hover:text-ink data-[state=open]:bg-fill data-[state=open]:text-ink', className]}
>
	{#snippet trigger()}<DotsThree size={22} weight="bold" aria-hidden="true" />{/snippet}
</Menu>
