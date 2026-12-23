<script lang="ts">
	import { CaretRight } from 'phosphor-svelte';
	import type { Snippet } from 'svelte';

	/** A part that most people do not need at once. */
	let { label, open = false, children }: { label: string; open?: boolean; children: Snippet } = $props();
</script>

<details {open} class="group/part">
	<summary class="flex min-h-11 w-fit cursor-pointer list-none items-center gap-2 pr-2 font-medium [&::-webkit-details-marker]:hidden">
		<CaretRight size={12} weight="bold" class="text-muted transition-[rotate] duration-(--t-quick) group-open/part:rotate-90" aria-hidden="true" />
		{label}
	</summary>
	<div class="pt-1 pb-3">{@render children()}</div>
</details>
