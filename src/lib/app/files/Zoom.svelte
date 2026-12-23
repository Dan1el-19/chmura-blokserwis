<script lang="ts">
	import { Dialog } from 'bits-ui';
	import { X } from 'phosphor-svelte';
	import type { Snippet } from 'svelte';
	import { page } from '$app/state';
	import { pop } from '../ui/motion.js';
	import { closeZoom } from './zoom.js';

	/** One file over the whole screen, shown while the address says so; it scrolls both ways. */
	let { name, children }: { name: string; children: Snippet } = $props();
</script>

<Dialog.Root bind:open={() => page.state.zoom === true, (open) => open || closeZoom()}>
	<Dialog.Portal>
		<Dialog.Content
			forceMount
			aria-describedby={undefined}
			class="fixed inset-0 z-[70] flex flex-col bg-panel pt-[env(safe-area-inset-top)] text-ink outline-none"
		>
			{#snippet child({ props, open })}
				{#if open}
					<div {...props} transition:pop|global={{ from: 0.97 }}>
						<div class="flex h-[58px] shrink-0 items-center pr-2 pl-5 desk:pl-8">
							<Dialog.Title class="min-w-0 grow truncate text-[1.0625rem] font-semibold" title={name}>{name}</Dialog.Title>
							<Dialog.Close
								aria-label="Zamknij powiększenie"
								class="grid size-11 shrink-0 cursor-pointer place-items-center rounded-[14px] hover:bg-fill"
							>
								<X size={20} weight="bold" aria-hidden="true" />
							</Dialog.Close>
						</div>
						<!-- svelte-ignore a11y_no_noninteractive_tabindex (lets the keyboard scroll the file) -->
						<div tabindex="0" role="group" aria-label="Powiększony plik" class="min-h-0 grow overflow-auto -outline-offset-2">
							{@render children()}
						</div>
					</div>
				{/if}
			{/snippet}
		</Dialog.Content>
	</Dialog.Portal>
</Dialog.Root>
