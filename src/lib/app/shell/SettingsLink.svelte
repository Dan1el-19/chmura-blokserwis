<script lang="ts">
	import { page } from '$app/state';
	import { SETTINGS } from '../paths.js';
	import NavItem from './NavItem.svelte';

	let { phone = false }: { phone?: boolean } = $props();
</script>

<NavItem {phone} href={SETTINGS} current={page.url.pathname === SETTINGS && 'page'}>
	<svg width="22" height="22" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="shrink-0">
		<g opacity=".45">
			<circle cx="10" cy="10" r="6" />
			<path
				d="M10 3.3v13.4M3.3 10h13.4M5.3 5.3l9.4 9.4M14.7 5.3l-9.4 9.4"
				fill="none"
				stroke="currentColor"
				stroke-width="3.2"
				stroke-linecap="round"
			/>
		</g>
		<circle cx="10" cy="10" r="3" />
	</svg>
	Ustawienia
</NavItem>
