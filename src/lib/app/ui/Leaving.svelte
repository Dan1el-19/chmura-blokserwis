<script lang="ts" generics="Value">
	import { untrack, type Snippet } from 'svelte';
	import { setLeaving } from './leaving.js';

	/**
	 * Shows a window while there is a value for it, and keeps it on the page until it has gone away.
	 * The window inside gets the last value, so nothing in it changes on the way out.
	 */
	let { value, children }: { value: Value | null | undefined; children: Snippet<[Value]> } = $props();

	let kept = $state.raw<{ value: Value }>();
	/** Counts the openings: a window opened again starts anew, also when the last one is still going away. */
	let opening = $state(0);
	let open = false;
	let swapped = false;

	$effect.pre(() => {
		const next = value;
		untrack(() => {
			const opens = next !== null && next !== undefined;
			if (opens && !open) {
				opening++;
				swapped = false;
			}
			open = opens;
			if (opens) kept = { value: next };
		});
	});

	setLeaving({
		get open() {
			return value !== null && value !== undefined;
		},
		get swapped() {
			return swapped;
		},
		came: () => (swapped = true),
		left: () => {
			queueMicrotask(() => {
				if (!open) kept = undefined;
			});
		}
	});
</script>

{#if kept}
	{#key opening}{@render children(kept.value)}{/key}
{/if}
