<script lang="ts">
	import { PUBLIC_QUOTES_API_URL } from '$app/env/public';
	import { page } from '$app/state';
	import { createQuery } from '@tanstack/svelte-query';
	import { getAccount } from '../auth/session.svelte.js';
	import { spaceIdOf, spacesOptions } from '../data/catalog.js';
	import { getDrag } from '../files/drag.svelte.js';
	import { currentView, QUOTES, showsFiles, showsQuotes, TRASH, viewHref, VIEWS, type View } from '../paths.js';
	import QuoteIcon from '../quotes/QuoteIcon.svelte';
	import NavItem from './NavItem.svelte';

	let { phone = false }: { phone?: boolean } = $props();

	const drag = getDrag();
	const account = getAccount();
	const spaces = createQuery(() => spacesOptions(account));
	const active = $derived(showsFiles(page.url.pathname) ? currentView(page.url.pathname) : undefined);
	const inFolder = $derived(page.url.searchParams.has('folder'));
</script>

{#snippet icon(view: View)}
	<svg width="22" height="22" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="shrink-0">
		{#if view === 'shared'}
			<g opacity=".45">
				<circle cx="13.4" cy="7" r="2.5" />
				<path d="M13.4 10.7c2.7 0 4.6 1.6 4.6 4 0 .8-.6 1.3-1.3 1.3h-2.6c.2-2.2-.7-3.9-2.3-4.9.5-.3 1-.4 1.6-.4Z" />
			</g>
			<circle cx="7.4" cy="6.5" r="3" />
			<path d="M2 15.3c0-2.8 2.4-4.6 5.4-4.6s5.4 1.8 5.4 4.6c0 .9-.6 1.5-1.5 1.5H3.5c-.9 0-1.5-.6-1.5-1.5Z" />
		{:else}
			<path d="M6.4 10V6.7a3.6 3.6 0 0 1 7.2 0V10" fill="none" stroke="currentColor" stroke-width="2.1" opacity=".45" />
			<path
				fill-rule="evenodd"
				d="M6.3 8.6h7.4a2.8 2.8 0 0 1 2.8 2.8v3.8a2.8 2.8 0 0 1-2.8 2.8H6.3a2.8 2.8 0 0 1-2.8-2.8v-3.8a2.8 2.8 0 0 1 2.8-2.8Zm3.7 3.1a1.6 1.6 0 1 0 0 3.2 1.6 1.6 0 0 0 0-3.2Z"
			/>
		{/if}
	</svg>
{/snippet}

<nav aria-label="Główna nawigacja" class={['flex flex-col', !phone && 'gap-0.5']}>
	{#each VIEWS as { view, label } (view)}
		{const current = $derived(view === active)}
		{const spaceId = $derived(spaceIdOf(spaces.data, view))}
		<NavItem
			{phone}
			href={viewHref(view)}
			current={current && (inFolder ? 'true' : 'page')}
			drop={drag.onto(spaceId ? { target: { spaceId, folderId: '', label }, path: [] } : undefined)}
		>
			{@render icon(view)}{label}
		</NavItem>
	{/each}
	{#if PUBLIC_QUOTES_API_URL}
		<NavItem
			{phone}
			href={QUOTES}
			current={showsQuotes(page.url.pathname) && 'page'}
		>
			<QuoteIcon size={22} />Wyceny
		</NavItem>
	{/if}
	<NavItem {phone} href={TRASH} current={page.url.pathname === TRASH && 'page'}>
		<svg width="22" height="22" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="shrink-0">
			<g opacity=".45">
				<rect x="7.2" y="1.9" width="5.6" height="3.6" rx="1.5" />
				<rect x="2.8" y="3.6" width="14.4" height="2.9" rx="1.45" />
			</g>
			<path d="M4.4 7.8h11.2l-.6 7.7a2.7 2.7 0 0 1-2.7 2.5H7.7A2.7 2.7 0 0 1 5 15.5Z" />
		</svg>
		Kosz
	</NavItem>
</nav>
