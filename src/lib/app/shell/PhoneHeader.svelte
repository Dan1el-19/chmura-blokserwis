<script lang="ts">
	import { CaretLeft, List, MagnifyingGlass, X } from 'phosphor-svelte';
	import { afterNavigate } from '$app/navigation';
	import { page } from '$app/state';
	import { showsFiles } from '../paths.js';
	import SearchField from '../files/SearchField.svelte';
	import Logo from '../ui/Logo.svelte';
	import { drawer, fade, pop } from '../ui/motion.js';
	import NavLinks from './NavLinks.svelte';
	import SettingsLink from './SettingsLink.svelte';
	import SignOut from './SignOut.svelte';
	import { getPageTitle } from './title.svelte.js';

	let { open = $bindable() }: { open: boolean } = $props();
	const pageTitle = getPageTitle();
	const title = $derived(pageTitle.current);
	/** Read with `?.`: when the next page has no parent, the link can update once more before it goes away. */
	const parent = $derived(title?.parent);
	let toggle = $state<HTMLButtonElement>();
	let opener = $state<HTMLButtonElement>();
	let find = $state(false);
	const searchable = $derived(showsFiles(page.url.pathname));
	const finding = $derived(searchable && (find || page.url.searchParams.has('szukaj')));

	// Typing changes the address with `goto`; any other navigation leaves the search.
	afterNavigate(({ type }) => {
		if (type !== 'goto') find = false;
	});

	const focusField = (box: HTMLElement) => {
		if (find) box.querySelector('input')?.focus();
	};

	const focusFirstLink = (menu: HTMLElement) => menu.querySelector('a')?.focus({ preventScroll: true });

	function close() {
		open = false;
		toggle?.focus();
	}

	function onkeydown(event: KeyboardEvent) {
		if (event.key !== 'Escape' || !open) return;
		event.preventDefault();
		close();
	}
</script>

<svelte:window {onkeydown} />

<header class="sticky top-0 z-30 bg-panel pt-[env(safe-area-inset-top)]">
	{#if finding && !open}
		<h1 class="sr-only">{title?.name}</h1>
		<div class="flex h-[54px] items-center pr-2 pl-3" {@attach focusField}>
			<SearchField
				phone
				onclose={() => {
					find = false;
					setTimeout(() => opener?.focus());
				}}
			/>
		</div>
	{:else}
	<!-- The menu comes out from under this bar. -->
	<div class="relative z-10 flex min-h-[54px] items-center bg-panel py-1 pr-2 pl-5">
		{#if title && !open}
			{#if parent}
				<a
					href={parent?.href}
					aria-label="Wróć do: {parent?.back ?? parent?.name}"
					class="-ml-3.5 grid size-11 shrink-0 place-items-center rounded-[14px] text-muted hover:bg-fill"
				>
					<CaretLeft size={18} weight="bold" aria-hidden="true" />
				</a>
			{/if}
			<div in:fade class="min-w-0 grow leading-[1.2]">
				{#if parent}<div class="truncate text-[0.8125rem] text-muted">{parent?.name}</div>{/if}
				<h1 class="line-clamp-2 min-h-[1.2em] text-[1.1875rem] font-semibold tracking-[-0.01em] wrap-anywhere">
					{title.name}
				</h1>
			</div>
		{:else}
			<div in:fade class="mr-auto"><Logo /></div>
		{/if}
		{#if searchable}
			<button
				bind:this={opener}
				type="button"
				aria-label="Szukaj"
				onclick={() => {
					open = false;
					find = true;
				}}
				class="grid size-11 shrink-0 cursor-pointer place-items-center rounded-[14px] hover:bg-fill"
			>
				<MagnifyingGlass size={21} weight="bold" aria-hidden="true" />
			</button>
		{/if}
		<button
			bind:this={toggle}
			type="button"
			aria-label={open ? 'Zamknij menu' : 'Otwórz menu'}
			aria-expanded={open}
			onclick={() => (open = !open)}
			class="grid size-11 shrink-0 cursor-pointer place-items-center rounded-[14px] hover:bg-fill"
		>
			{#if open}
				<span in:pop={{ from: 0.6 }}><X size={21} weight="bold" aria-hidden="true" /></span>
			{:else}
				<span in:pop={{ from: 0.6 }}><List size={23} weight="bold" aria-hidden="true" /></span>
			{/if}
		</button>
	</div>
	{/if}
	<!-- Keeps the rounded top edge of the content in place while it scrolls. -->
	<div class="pointer-events-none absolute inset-x-0 top-full h-[26px] overflow-hidden">
		<div class="h-[52px] rounded-t-[26px] shadow-[0_0_0_26px_var(--c-panel)]"></div>
	</div>
	{#if open}
		<!-- A second way to close; the button above does the same for keyboard and screen reader. -->
		<div
			aria-hidden="true"
			onclick={close}
			transition:fade
			class="absolute inset-x-0 top-full h-dvh touch-none bg-veil backdrop-blur-[9px]"
		></div>
		<div
			transition:drawer
			class="absolute inset-x-0 top-full rounded-b-[28px] bg-panel px-3 pt-1.5 pb-3.5 shadow-pop"
			{@attach focusFirstLink}
		>
			<NavLinks phone />
			<div class="mx-4 my-2 h-px bg-line"></div>
			<SettingsLink phone />
			<SignOut phone />
		</div>
	{/if}
</header>
