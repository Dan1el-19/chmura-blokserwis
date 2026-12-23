<script module lang="ts">
	import type { Component, Snippet } from 'svelte';

	export type Action = {
		label: string;
		/** A shorter label for the phone. */
		short?: string;
		/** On the phone the button shows only this. */
		icon?: Component<{ size?: number; weight?: 'bold' }>;
		variant?: 'quiet' | 'solid' | 'accent';
		disabled?: boolean;
		run: () => unknown;
	};
</script>

<script lang="ts">
	import type { WizardStage } from '#lib/quotes/wizard-state.js';
	import { QUOTES } from '../paths.js';
	import { getScreens, type Place } from '../shell/screens.js';
	import { getPageTitle } from '../shell/title.svelte.js';
	import Button from '../ui/Button.svelte';
	import { desk } from '../ui/desk.js';
	import Steps from './Steps.svelte';

	type Props = {
		title: string;
		/** What is being done now; the phone shows it as the title. */
		step?: string;
		/** Leaves the steps out when missing. */
		stage?: WizardStage;
		furthest?: number;
		actions: Action[];
		/** Whether the changes are saved. */
		status?: string;
		/** What went wrong; always in sight. */
		error?: string;
		onstep?: (stage: WizardStage) => void;
		/** Where this screen lies among the others, so its content comes in from the right side. */
		place: Place;
		/** A skeleton stands in for the content. */
		waiting?: boolean;
		children: Snippet;
	};
	let { title, step, stage, furthest = 0, actions, status, error, onstep, place, waiting = false, children }: Props = $props();

	const screens = getScreens();

	getPageTitle().show(() =>
		step
			? { name: step, parent: { name: title, href: QUOTES, back: 'Wyceny' } }
			: { name: title, parent: { name: 'Wyceny', href: QUOTES } }
	);
	const barred = $derived(!desk.current && (actions.length > 0 || Boolean(status || error)));
</script>

<svelte:head>
	<title>{title} | Chmura Blokserwis</title>
</svelte:head>

{#if desk.current}
	<div class="sticky top-0 z-20 -mx-[18px] bg-canvas px-7">
	<div class="flex h-[84px] items-center gap-2">
		<div class="flex min-w-0 grow gap-2.5 text-[1.5625rem] leading-[1.2] tracking-[-0.01em]">
			<a href={QUOTES} class="-mx-1 shrink-0 rounded-lg px-1 text-muted hover:text-ink">Wyceny</a>
			<span aria-hidden="true" class="text-muted">/</span>
			<h1 class="truncate font-semibold" {title}>{title}</h1>
		</div>
		{#if status}<span role="status" class="shrink-0 px-2 text-sm text-muted">{status}</span>{/if}
		{#each actions as { label, variant, disabled, run } (label)}
			<Button {variant} {disabled} onclick={run}>{label}</Button>
		{/each}
	</div>
	{#if error}<p role="alert" class="pb-4 text-danger">{error}</p>{/if}
	</div>
{/if}

<div class={['desk:px-2.5', !stage && 'pt-4 desk:pt-0', barred && 'pb-6']}>
	{#if stage}<Steps {stage} {furthest} {onstep} />{/if}
	{#if step}<h2 class="sr-only not-desk:hidden">{step}</h2>{/if}
	<div {@attach waiting ? screens.wait(place) : screens.show(place)}>{@render children()}</div>
</div>

{#if barred}
	<div
		data-bottom-bar
		class="fixed inset-x-3 bottom-[calc(22px+env(safe-area-inset-bottom))] z-20 rounded-3xl bg-canvas/85 p-1.5 shadow-pop ring-1 ring-edge backdrop-blur-[14px] backdrop-saturate-[1.8] ring-inset"
	>
	{#if error}<p role="alert" class="px-3 pt-1.5 pb-2 leading-snug text-danger">{error}</p>{/if}
	<div role="toolbar" aria-label="Działania" class="flex gap-1.5">
		{#if status}<span role="status" class="grow self-center px-2 text-sm text-muted">{status}</span>{/if}
		{#each actions as { label, short, icon: Icon, variant = 'quiet', disabled, run } (label)}
			<Button
				{variant}
				{disabled}
				onclick={run}
				aria-label={label}
				class={['h-[50px]! rounded-[18px]!', Icon ? 'w-[50px] shrink-0 px-0!' : 'min-w-0 grow px-[15px]! leading-[1.2] whitespace-normal!']}
			>
				{#if Icon}<Icon size={20} weight="bold" />{:else}{short ?? label}{/if}
			</Button>
		{/each}
	</div>
	</div>
{/if}
