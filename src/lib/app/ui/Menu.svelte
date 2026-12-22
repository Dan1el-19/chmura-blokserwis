<script lang="ts">
	import { DropdownMenu } from 'bits-ui';
	import type { Component, Snippet } from 'svelte';

	type Item = {
		id: string;
		label: string;
		icon?: Component;
		danger?: boolean;
		disabled?: boolean;
		run: () => void;
	};
	let { label, items, trigger }: { label: string; items: Item[]; trigger: Snippet } = $props();
</script>

<DropdownMenu.Root>
	<DropdownMenu.Trigger
		aria-label={label}
		class="flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-xl hover:bg-fill desk:min-h-10 desk:min-w-10"
	>
		{@render trigger()}
	</DropdownMenu.Trigger>
	<DropdownMenu.Portal>
		<DropdownMenu.Content
			align="end"
			sideOffset={6}
			collisionPadding={8}
			class="z-50 w-[210px] rounded-[14px] bg-pop p-1.5 text-ink shadow-pop ring-1 ring-edge backdrop-blur-xl outline-none"
		>
			{#each items as item (item.id)}
				<DropdownMenu.Item
					disabled={item.disabled}
					onSelect={item.run}
					class={[
						'flex h-[46px] cursor-pointer items-center gap-2.5 rounded-[9px] px-2.5 font-medium outline-none select-none data-disabled:cursor-default data-disabled:opacity-50 data-highlighted:bg-fill desk:h-[38px]',
						item.danger && 'text-danger'
					]}
				>
					{#if item.icon}<item.icon aria-hidden="true" size={18} />{/if}
					{item.label}
				</DropdownMenu.Item>
			{/each}
		</DropdownMenu.Content>
	</DropdownMenu.Portal>
</DropdownMenu.Root>
