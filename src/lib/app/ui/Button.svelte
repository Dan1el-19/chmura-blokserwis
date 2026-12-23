<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLButtonAttributes } from 'svelte/elements';

	type Props = {
		variant?: 'solid' | 'accent' | 'quiet' | 'danger' | 'outline';
		/** `large` matches the height of a form field. */
		size?: 'normal' | 'large';
		children: Snippet;
	} & HTMLButtonAttributes;

	let {
		variant = 'quiet',
		size = 'normal',
		type = 'button',
		class: className,
		children,
		...rest
	}: Props = $props();

	const variants = {
		solid: 'bg-solid text-on-solid enabled:hover:opacity-90',
		accent: 'bg-accent text-on-accent enabled:hover:brightness-110',
		quiet: 'bg-fill text-ink enabled:hover:brightness-95',
		danger: 'bg-fill text-danger enabled:hover:brightness-95',
		outline: 'text-ink inset-ring inset-ring-line enabled:hover:bg-hover'
	};
	const sizes = {
		normal: 'h-11 rounded-xl px-[17px] desk:h-10',
		large: 'h-[52px] w-full rounded-2xl px-4 desk:h-12'
	};
</script>

<button
	{type}
	class={[
		'press flex cursor-pointer items-center justify-center gap-2 font-semibold whitespace-nowrap disabled:cursor-default disabled:opacity-55',
		variants[variant],
		sizes[size],
		className
	]}
	{...rest}
>
	{@render children()}
</button>
