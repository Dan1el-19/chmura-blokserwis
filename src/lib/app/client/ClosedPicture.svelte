<script lang="ts">
	let { kind }: { kind: 'lock' | 'link' } = $props();
</script>

<svg viewBox="0 0 20 20" aria-hidden="true" class="size-[92px] text-faint opacity-50 desk:size-[150px]">
	{#if kind === 'lock'}
		<path d="M6.4 10V6.7a3.6 3.6 0 0 1 7.2 0V10" fill="none" stroke="currentColor" stroke-width="2.1" opacity=".45" />
		<path
			fill="currentColor"
			fill-rule="evenodd"
			d="M6.3 8.6h7.4a2.8 2.8 0 0 1 2.8 2.8v3.8a2.8 2.8 0 0 1-2.8 2.8H6.3a2.8 2.8 0 0 1-2.8-2.8v-3.8a2.8 2.8 0 0 1 2.8-2.8Zm3.7 3.1a1.6 1.6 0 1 0 0 3.2 1.6 1.6 0 0 0 0-3.2Z"
		/>
	{:else}
		<g fill="none" stroke="currentColor" stroke-width="2.2" transform="rotate(-45 10 10)">
			<rect x="8.9" y="6.9" width="9.6" height="6.2" rx="3.1" opacity=".45" />
			<rect x="1.5" y="6.9" width="9.6" height="6.2" rx="3.1" />
		</g>
	{/if}
</svg>
