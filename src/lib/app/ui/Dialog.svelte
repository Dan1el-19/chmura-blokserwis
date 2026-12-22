<script lang="ts">
	import { Dialog } from 'bits-ui';
	import type { Snippet } from 'svelte';

	type Props = { open: boolean; title: string; children: Snippet; footer?: Snippet };
	let { open = $bindable(), title, children, footer }: Props = $props();
</script>

<Dialog.Root bind:open>
	<Dialog.Portal>
		<Dialog.Overlay class="fixed inset-0 z-40 bg-veil backdrop-blur-[7px]" />
		<Dialog.Content
			aria-describedby={undefined}
			class="fixed inset-x-0 bottom-0 z-50 flex max-h-[calc(100dvh-24px)] flex-col gap-5 overflow-y-auto rounded-t-[26px] bg-canvas p-5 pb-[max(20px,env(safe-area-inset-bottom))] text-ink shadow-pop outline-none desk:inset-x-auto desk:top-1/2 desk:bottom-auto desk:left-1/2 desk:w-[440px] desk:-translate-x-1/2 desk:-translate-y-1/2 desk:rounded-3xl desk:p-6"
		>
			<Dialog.Title class="text-xl font-semibold wrap-anywhere">{title}</Dialog.Title>
			{@render children()}
			{#if footer}
				<div class="flex justify-end gap-2.5">{@render footer()}</div>
			{/if}
		</Dialog.Content>
	</Dialog.Portal>
</Dialog.Root>
