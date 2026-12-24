<script lang="ts">
	import { createQuery } from '@tanstack/svelte-query';
	import { page } from '$app/state';
	import { getAccount } from '../auth/session.svelte.js';
	import { limitsOptions } from '../data/settings.js';
	import { ADMIN, showsAdmin } from '../paths.js';
	import NavItem from './NavItem.svelte';

	let { phone = false }: { phone?: boolean } = $props();

	const account = getAccount();
	const limits = createQuery(() => limitsOptions(account));
	const current = $derived(page.url.pathname === ADMIN ? 'page' : showsAdmin(page.url.pathname) && 'true');
</script>

{#if limits.data?.canManage}
	<NavItem {phone} href={ADMIN} {current}>
		<svg width="22" height="22" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="shrink-0">
			<path
				opacity=".45"
				d="M9.1 2.1a2.4 2.4 0 0 1 1.8 0l4.6 1.8a1.9 1.9 0 0 1 1.2 1.8v3.9c0 4-2.5 6.9-5.9 8.2a2.3 2.3 0 0 1-1.6 0c-3.4-1.3-5.9-4.2-5.9-8.2V5.7a1.9 1.9 0 0 1 1.2-1.8Z"
			/>
			<circle cx="10" cy="7.9" r="2.2" />
			<path d="M6.2 13.6c.4-1.9 1.9-2.9 3.8-2.9s3.4 1 3.8 2.9c.1.5-.2.9-.7.9H6.9c-.5 0-.8-.4-.7-.9Z" />
		</svg>
		Administracja
	</NavItem>
{/if}
