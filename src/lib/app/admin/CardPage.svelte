<script lang="ts">
	import { ADMIN } from '../paths.js';
	import { getScreens } from '../shell/screens.js';
	import { getPageTitle } from '../shell/title.svelte.js';
	import Failure from '../ui/Failure.svelte';
	import AdminGate from './AdminGate.svelte';
	import CardSkeleton from './CardSkeleton.svelte';
	import { CARDS } from './cards.js';

	/** The frame of every card: the title, the way back, the permission and the loading. */
	let { id }: { id: string } = $props();

	const screens = getScreens();
	const card = $derived(CARDS.find((item) => item.id === id));
	const name = $derived(card?.name ?? 'Nie ma takiej karty');

	getPageTitle().show(() => ({ name, parent: { name: 'Administracja', href: ADMIN } }));
</script>

<svelte:head>
	<title>{name} | Chmura Blokserwis</title>
</svelte:head>

<!-- On the phone the header shows the title. -->
<div class="hidden h-[84px] items-center gap-2.5 px-2.5 text-[1.5625rem] leading-[1.2] tracking-[-0.01em] desk:flex">
	<a href={ADMIN} class="-mx-1 shrink-0 rounded-lg px-1 text-muted hover:text-ink">Administracja</a>
	<span aria-hidden="true" class="text-muted">/</span>
	<h1 class="truncate font-semibold">{name}</h1>
</div>

<div {@attach screens.show({ path: ['admin', id] })}>
	<AdminGate>
		{#if card}
			<svelte:boundary>
				{const Content = $derived((await card.load()).default)}
				<Content />
				{#snippet pending()}<CardSkeleton />{/snippet}
				{#snippet failed(error)}
					<!-- After a new version is deployed the old files are gone, so only the whole page can load again. -->
					<Failure {error} busy={false} retry={() => location.reload()} />
				{/snippet}
			</svelte:boundary>
		{:else}
			<p class="py-4 desk:px-2.5">
				Tej karty nie ma w panelu.
				<a href={ADMIN} class="inline-flex min-h-11 items-center font-medium underline">Zobacz wszystkie</a>
			</p>
		{/if}
	</AdminGate>
</div>
