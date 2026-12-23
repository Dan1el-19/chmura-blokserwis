<script lang="ts">
	import { DropdownMenu } from 'bits-ui';
	import { Check } from 'phosphor-svelte';
	import type { Component, Snippet } from 'svelte';
	import type { ClassValue } from 'svelte/elements';
	import { pop } from './motion.js';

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

	let open = $state(false);
	/** Every row has a menu, so the content waits for the first opening. */
	let used = $state(false);

	/** Where the press that opened the menu began. A release at the same spot chooses nothing, even when the menu has come under it. */
	let opening: PointerEvent | undefined;
	function ignoreOpening(event: PointerEvent) {
		if (opening && Math.hypot(event.clientX - opening.clientX, event.clientY - opening.clientY) < 4) event.preventDefault();
		opening = undefined;
	}
</script>

<DropdownMenu.Root
	bind:open={() => open, (next) => {
		open = next;
		used ||= next;
	}}
>
	<DropdownMenu.Trigger
		aria-label={label}
		class={['press flex cursor-pointer items-center', className]}
		onpointerdown={(event) => (opening = event)}
	>
		{@render trigger()}
	</DropdownMenu.Trigger>
	{#if used}
		<DropdownMenu.Portal>
			<DropdownMenu.Content
				forceMount
				align="end"
				{side}
				sideOffset={side === 'top' ? 14 : 6}
				collisionPadding={8}
				class="z-50 max-h-(--bits-dropdown-menu-content-available-height) w-[210px] origin-(--bits-dropdown-menu-content-transform-origin) overflow-y-auto rounded-[14px] glass p-1.5 text-ink outline-none"
			>
				{#snippet child({ wrapperProps, props, open })}
					{#if open}
						<div {...wrapperProps}>
							<div
								{...props}
								onpointerdowncapture={() => (opening = undefined)}
								onpointerupcapture={ignoreOpening}
								transition:pop|global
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
							</div>
						</div>
					{/if}
				{/snippet}
			</DropdownMenu.Content>
		</DropdownMenu.Portal>
	{/if}
</DropdownMenu.Root>
