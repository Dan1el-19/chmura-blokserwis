<script lang="ts">
	import type { HTMLInputAttributes } from 'svelte/elements';

	type Props = { label: string; value: string } & Omit<HTMLInputAttributes, 'value'>;

	let { label, value = $bindable(), class: className, ...rest }: Props = $props();
</script>

<label class={['flex flex-col gap-[7px] text-sm text-muted', className]}>
	{label}
	<input
		bind:value
		class="h-[52px] w-full min-w-0 rounded-2xl bg-fill px-4 text-base text-ink focus:outline-2 focus:outline-focus desk:h-12"
		{...rest}
	/>
</label>
