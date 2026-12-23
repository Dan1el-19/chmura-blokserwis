<script lang="ts">
	import { Dialog } from 'bits-ui';
	import { X } from 'phosphor-svelte';
	import { onMount, type Snippet } from 'svelte';
	import { getLeaving } from './leaving.js';
	import { fade, sheet } from './motion.js';

	type Props = {
		open: boolean;
		title: string;
		subtitle?: string;
		/** Buttons beside the title; with them comes one that closes the window. */
		tools?: Snippet;
		children: Snippet;
		footer?: Snippet;
	};
	let { open = $bindable(), title, subtitle, tools, children, footer }: Props = $props();

	const leaving = getLeaving();
	const swapped = leaving?.swapped;
	onMount(() => leaving?.came());
</script>

<Dialog.Root bind:open={() => open && leaving?.open !== false, (next) => (open = next)}>
	<Dialog.Portal>
		<Dialog.Overlay forceMount class="fixed inset-0 z-50 bg-veil backdrop-blur-[7px]">
			{#snippet child({ props, open })}
				{#if open}<div {...props} transition:fade|global={{ swapped }}></div>{/if}
			{/snippet}
		</Dialog.Overlay>
		<Dialog.Content
			forceMount
			aria-describedby={undefined}
			class="fixed inset-x-2 bottom-[max(8px,env(safe-area-inset-bottom))] z-50 flex max-h-[calc(100dvh-24px)] flex-col gap-[18px] overflow-y-auto rounded-t-[34px] rounded-b-edge glass px-[18px] pt-[22px] pb-[18px] text-ink outline-none desk:inset-x-auto desk:top-1/2 desk:bottom-auto desk:left-1/2 desk:w-[460px] desk:-translate-x-1/2 desk:-translate-y-1/2 desk:rounded-[26px] desk:p-[26px]"
		>
			{#snippet child({ props, open })}
				{#if open}
					<div {...props} transition:sheet|global={{ swapped }} onoutroend={() => leaving?.left()}>
						<div class="flex items-start">
							<div class="min-w-0 grow">
								<Dialog.Title class="text-[1.1875rem] leading-[1.3] font-semibold tracking-[-0.01em] wrap-anywhere">
									{title}
								</Dialog.Title>
								{#if subtitle}<div class="truncate text-sm text-muted" title={subtitle}>{subtitle}</div>{/if}
							</div>
							{#if tools}
								<div class="-mt-1 -mr-2 flex shrink-0">
									{@render tools()}
									<Dialog.Close
										aria-label="Zamknij"
										class="grid size-11 cursor-pointer place-items-center rounded-[14px] hover:bg-fill"
									>
										<X size={18} weight="bold" aria-hidden="true" />
									</Dialog.Close>
								</div>
							{/if}
						</div>
						{@render children()}
						{#if footer}
							<div class="flex justify-end gap-2 [&>*]:h-[50px] [&>*]:grow [&>*]:rounded-[18px] desk:[&>*]:h-[42px] desk:[&>*]:grow-0 desk:[&>*]:rounded-[13px]">
								{@render footer()}
							</div>
						{/if}
					</div>
				{/if}
			{/snippet}
		</Dialog.Content>
	</Dialog.Portal>
</Dialog.Root>
