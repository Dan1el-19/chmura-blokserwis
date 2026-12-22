<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLInputAttributes } from 'svelte/elements';

	type Props = {
		label: string;
		value: string;
		/** `compact` is for forms with several fields side by side. */
		size?: 'normal' | 'compact';
		/** What is wrong with the value. */
		error?: string;
		/** Said under the field while there is no error. */
		note?: string;
		/** Shown right under the field. */
		children?: Snippet;
	} & Omit<HTMLInputAttributes, 'value' | 'size' | 'children'>;

	let { label, value = $bindable(), size = 'normal', error, note, children, class: className, ...rest }: Props = $props();

	const id = $props.id();
</script>

<div class={['flex min-w-0 flex-col gap-[7px] text-sm text-muted', className]}>
	<label class="flex flex-col gap-[7px]">
		{label}
		<input
			bind:value
			aria-invalid={error ? true : undefined}
			aria-describedby={error || note ? id : undefined}
			class={[
				'w-full min-w-0 bg-fill text-base text-ink focus:outline-2 focus:outline-focus',
				size === 'compact' ? 'h-11 rounded-xl px-3.5' : 'h-[52px] rounded-2xl px-4 desk:h-12'
			]}
			{...rest}
		/>
	</label>
	{@render children?.()}
	{#if error}
		<p {id} class="leading-[1.45] text-danger">{error}</p>
	{:else if note}
		<p {id} class="leading-[1.45]">{note}</p>
	{/if}
</div>
