<script lang="ts">
	import { getAppSession } from '../auth/session.svelte.js';

	let { phone = false }: { phone?: boolean } = $props();
	const session = getAppSession();
</script>

{#if session.message}
	<p role="alert" class="px-3 py-2 text-sm wrap-anywhere text-danger">{session.message}</p>
{/if}
<button type="button" class={['nav-item', phone && 'nav-item-phone']} onclick={() => session.signOut()}>
	<svg width="22" height="22" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="shrink-0">
		<rect x="2.6" y="2.6" width="9.6" height="14.8" rx="3" opacity=".42" />
		<path
			d="M8.6 10h8M13.6 6.7 16.9 10l-3.3 3.3"
			fill="none"
			stroke="currentColor"
			stroke-width="2.2"
			stroke-linecap="round"
			stroke-linejoin="round"
		/>
	</svg>
	Wyloguj
</button>
