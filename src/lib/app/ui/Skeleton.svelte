<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ClassValue } from 'svelte/elements';
	import { dissolve } from './motion.js';

	/** Grey shapes in place of what is loading; a screen reader hears `label` instead. */
	let { label, class: className, children }: { label: string; class?: ClassValue; children: Snippet } = $props();
</script>

<div role="status" out:dissolve>
	<span class="sr-only">{label}</span>
	<div aria-hidden="true" class={['shapes', className]}>{@render children()}</div>
</div>

<style>
	@media (prefers-reduced-motion: no-preference) {
		.shapes {
			animation: breathe 1.6s ease-in-out infinite;
		}
	}
	@keyframes breathe {
		50% {
			opacity: 0.5;
		}
	}
</style>
