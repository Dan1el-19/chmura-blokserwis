<script lang="ts" generics="Value extends string | number">
	type Props = {
		label: string;
		options: { value: Value; label: string }[];
		value: Value;
		onchange: (value: Value) => void;
		/** Takes the whole width also on the desktop. */
		wide?: boolean;
	};
	let { label, options, value, onchange, wide = false }: Props = $props();

	const name = $props.id();
</script>

<div
	role="radiogroup"
	aria-label={label}
	class={['flex rounded-[13px] bg-hover p-[3px] inset-ring inset-ring-line', !wide && 'desk:inline-flex']}
>
	{#each options as option (option.value)}
		<label
			class="grid min-h-11 grow basis-0 cursor-pointer place-items-center rounded-[10px] px-1 text-center font-medium text-muted has-checked:bg-fill has-checked:font-semibold has-checked:text-ink has-focus-visible:outline-2 has-focus-visible:outline-focus desk:min-h-[34px] desk:basis-auto desk:px-4"
		>
			<input
				type="radio"
				{name}
				class="sr-only"
				checked={option.value === value}
				onchange={() => onchange(option.value)}
			/>
			{option.label}
		</label>
	{/each}
</div>
