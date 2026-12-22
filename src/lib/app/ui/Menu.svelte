<script lang="ts">
	import { DropdownMenu } from 'bits-ui';
	import { Check } from 'phosphor-svelte';
	import type { Component, Snippet } from 'svelte';
	import type { ClassValue } from 'svelte/elements';

	type Item = {
		id: string;
		label: string;
		icon?: Component;
		danger?: boolean;
		disabled?: boolean;
		/** Present on choices, of which one per section is made. */
		checked?: boolean;
		/** Draws a line above the item. */
		section?: boolean;
		run: () => void;
	};
	type Props = {
		label: string;
		items: Item[];
		trigger: Snippet;
		/** Replaces the look of the trigger. */
		class?: ClassValue;
		side?: 'top' | 'bottom';
	};
	let {
		label,
		items,
		trigger,
		class: className = 'min-w-11 justify-center rounded-xl hover:bg-fill desk:min-w-10 min-h-11 desk:min-h-10',
		side = 'bottom'
	}: Props = $props();
</script>

<DropdownMenu.Root>
	<DropdownMenu.Trigger
		aria-label={label}
		class={['flex cursor-pointer items-center', className]}
	>
		{@render trigger()}
	</DropdownMenu.Trigger>
	<DropdownMenu.Portal>
		<DropdownMenu.Content
			align="end"
			{side}
			sideOffset={side === 'top' ? 14 : 6}
			collisionPadding={8}
			class="z-50 max-h-(--bits-dropdown-menu-content-available-height) w-[210px] overflow-y-auto rounded-[14px] bg-pop p-1.5 text-ink shadow-pop ring-1 ring-edge backdrop-blur-xl outline-none"
		>
			{#each items as item (item.id)}
				{#if item.section}<DropdownMenu.Separator class="mx-2.5 my-1.5 h-px bg-line" />{/if}
				<DropdownMenu.Item
					disabled={item.disabled}
					onSelect={item.run}
					class={[
						'flex min-h-[46px] cursor-pointer items-center gap-2.5 rounded-[9px] px-2.5 text-base font-medium outline-none desk:text-[0.9375rem] select-none data-disabled:cursor-default data-disabled:opacity-50 data-highlighted:bg-fill desk:min-h-[38px]',
						item.danger && 'text-danger'
					]}
				>
					{#snippet child({ props })}
						<!-- Bits UI sets `role` itself, so choices replace it here. -->
						<div
							{...props}
							role={item.checked === undefined ? 'menuitem' : 'menuitemradio'}
							aria-checked={item.checked}
						>
							{#if item.icon}<item.icon aria-hidden="true" size={18} />{/if}
							{item.label}
							{#if item.checked}<Check class="ml-auto" size={15} weight="bold" aria-hidden="true" />{/if}
						</div>
					{/snippet}
				</DropdownMenu.Item>
			{/each}
		</DropdownMenu.Content>
	</DropdownMenu.Portal>
</DropdownMenu.Root>
