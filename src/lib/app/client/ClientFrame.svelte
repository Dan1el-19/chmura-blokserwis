<script lang="ts">
	import { CaretLeft } from 'phosphor-svelte';
	import type { Snippet } from 'svelte';
	import Logo from '../ui/Logo.svelte';

	type Props = {
		title: string;
		/** Above the title, on the phone only. */
		picture?: Snippet;
		/** Leads one step up. */
		back?: { name: string; href: string };
		/** Under the title. */
		about?: Snippet;
		/** On the computer, to the right of the title. */
		children: Snippet;
	};
	let { title, picture, back, about, children }: Props = $props();
</script>

<svelte:head>
	<title>{title} | Chmura Blokserwis</title>
	<meta name="robots" content="noindex, nofollow, noarchive" />
	<meta name="referrer" content="no-referrer" />
</svelte:head>

<div class="flex min-h-dvh flex-col bg-panel desk:flex-row">
	<div
		class="flex flex-col desk:sticky desk:top-0 desk:h-dvh desk:w-[380px] desk:shrink-0 desk:overflow-y-auto desk:border-r desk:border-line"
	>
		<header class="flex h-[54px] shrink-0 items-start px-5 pt-3 desk:h-[120px] desk:px-8 desk:pt-[26px]"><Logo /></header>
		<div class="rounded-t-[26px] bg-canvas px-5 pt-4 desk:rounded-none desk:bg-panel desk:px-8 desk:pt-0 desk:pb-8">
			{#if back}
				<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- made with resolve -->
				<a href={back.href} class="-mt-1.5 -ml-1 flex min-h-11 w-fit max-w-full items-center gap-2 text-muted hover:text-ink desk:-mt-4 desk:mb-2">
					<CaretLeft size={16} weight="bold" class="shrink-0" aria-hidden="true" />
					<span class="truncate">{back.name}</span>
				</a>
			{/if}
			{#if picture}<div class="grid place-items-center pt-10 pb-[34px] desk:hidden">{@render picture()}</div>{/if}
			<h1
				tabindex="-1"
				class="pt-2 text-[1.5625rem] leading-[1.2] font-semibold tracking-[-0.015em] wrap-anywhere outline-none desk:pt-0 desk:text-[1.625rem]"
			>
				{title}
			</h1>
			{@render about?.()}
		</div>
	</div>
	<main class="flex min-w-0 grow flex-col bg-canvas">{@render children()}</main>
</div>
