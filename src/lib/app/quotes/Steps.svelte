<script lang="ts">
	import { Check } from 'phosphor-svelte';
	import { wizardLabels, wizardStages, wizardStep, type WizardStage } from '#lib/quotes/wizard-state.js';

	type Props = {
		stage: WizardStage;
		/** The last step that can be opened. */
		furthest: number;
		onstep?: (stage: WizardStage) => void;
	};
	let { stage, furthest, onstep }: Props = $props();

	const current = $derived(wizardStep(stage));
</script>

<nav aria-label="Etapy wyceny" class="pt-3 desk:-ml-2.5 desk:pt-0 desk:pb-5">
	<ol class="flex gap-[5px] desk:flex-wrap desk:gap-1">
		{#each wizardStages as item, index (item)}
			{const now = $derived(index === current)}
			{const done = $derived(index < current)}
			<li class="grow basis-0 desk:grow-0 desk:basis-auto">
				<button
					type="button"
					aria-current={now ? 'step' : undefined}
					aria-label={wizardLabels[item]}
					disabled={!onstep || index > furthest}
					onclick={() => now || onstep?.(item)}
					class={[
						'group flex h-11 w-full cursor-pointer items-center gap-2.5 rounded-[14px] font-medium whitespace-nowrap text-muted disabled:cursor-default desk:pr-[15px] desk:pl-[9px]',
						now && 'desk:bg-fill desk:font-semibold desk:text-ink',
						!now && index <= furthest && 'enabled:hover:text-ink desk:enabled:hover:bg-hover'
					]}
				>
					<!-- Five strokes on the phone, numbers on the desktop. -->
					<span
						aria-hidden="true"
						class={['h-[5px] w-full rounded-[3px] desk:hidden', now ? 'bg-focus' : index <= furthest ? 'bg-focus/50' : 'bg-fill']}
					></span>
					<span
						aria-hidden="true"
						class={[
							'hidden size-[26px] place-items-center rounded-full text-[0.8125rem] font-semibold desk:grid',
							now ? 'bg-solid text-on-solid' : 'bg-fill',
							done && 'text-focus'
						]}
					>
						{#if done}<Check size={14} weight="bold" />{:else}{index + 1}{/if}
					</span>
					<span class="hidden desk:inline">{wizardLabels[item]}</span>
				</button>
			</li>
		{/each}
	</ol>
</nav>
