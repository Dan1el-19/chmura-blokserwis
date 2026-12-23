<script lang="ts">
	import { X } from 'phosphor-svelte';
	import { pop } from './motion.js';
	import type { Toasts } from './toast.svelte.js';

	type Props = {
		toasts: Toasts;
		/** Keeps the message out of the left column. */
		class?: string;
	};
	let { toasts, class: className = 'desk:left-[276px]' }: Props = $props();

	const notice = $derived(toasts.current);

	function undo() {
		const { undo } = notice!;
		toasts.dismiss();
		undo?.();
	}
</script>

<!-- Stays in the page while empty, so screen readers announce what appears in it. -->
<div role="status" class={['toast pointer-events-none fixed inset-x-3 z-[60] flex justify-center', className]}>
	{#if notice}
		<div
			transition:pop={{ from: 0.96, y: 16 }}
			class="pointer-events-auto flex min-w-0 items-center rounded-2xl glass p-1.5"
		>
			<span class="min-w-0 px-3.5 py-2 leading-[1.375rem] wrap-anywhere">{notice.text}</span>
			{#if notice.undo}
				<button
					type="button"
					onclick={undo}
					class="h-11 shrink-0 cursor-pointer rounded-[9px] px-3 font-semibold text-focus hover:bg-fill desk:h-[38px]"
				>
					Cofnij
				</button>
				<button
					type="button"
					aria-label="Zamknij komunikat"
					onclick={() => toasts.dismiss()}
					class="grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-[9px] text-muted hover:bg-fill desk:h-[38px] desk:w-[39px]"
				>
					<X size={15} weight="bold" aria-hidden="true" />
				</button>
			{/if}
		</div>
	{/if}
</div>

<style>
	.toast {
		bottom: calc(96px + env(safe-area-inset-bottom));
	}
	@media (min-width: 900px) {
		.toast {
			bottom: 26px;
		}
	}
	:global(body:has([data-bottom-bar])) .toast {
		bottom: calc(96px + env(safe-area-inset-bottom));
	}
	@media (max-width: 899.98px) {
		:global(body:has([data-transfer-card]):not(:has([data-bottom-bar]))) .toast {
			bottom: calc(100px + env(safe-area-inset-bottom));
		}
		:global(body:has([data-transfer-card]):has([data-bottom-bar])) .toast {
			bottom: calc(172px + env(safe-area-inset-bottom));
		}
	}
	/* An open window covers the bottom of the page. */
	:global(body:has([role='dialog'][data-state='open'])) .toast {
		top: calc(14px + env(safe-area-inset-top));
		bottom: auto;
	}
</style>
