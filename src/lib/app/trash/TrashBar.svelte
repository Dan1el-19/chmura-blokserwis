<script lang="ts">
	import type { Selection } from '../files/selection.svelte.js';
	import SelectionFrame, { action, tool } from '../files/SelectionFrame.svelte';

	let { selection, ondelete, onrestore }: { selection: Selection; ondelete: () => void; onrestore: () => void } = $props();
</script>

<SelectionFrame {selection}>
	<button type="button" aria-label="Usuń na zawsze" onclick={ondelete} class={[tool, 'w-[50px] text-danger desk:w-auto desk:px-3']}>
		<svg width="22" height="22" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="desk:hidden">
			<g opacity=".45">
				<rect x="7.2" y="1.9" width="5.6" height="3.6" rx="1.5" />
				<rect x="2.8" y="3.6" width="14.4" height="2.9" rx="1.45" />
			</g>
			<path d="M4.4 7.8h11.2l-.6 7.7a2.7 2.7 0 0 1-2.7 2.5H7.7A2.7 2.7 0 0 1 5 15.5Z" />
		</svg>
		<span class="hidden desk:inline">Usuń na zawsze</span>
	</button>
	<button type="button" onclick={onrestore} class={action}>Przywróć</button>
</SelectionFrame>
