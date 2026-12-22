<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLButtonAttributes } from 'svelte/elements';

	type Props = {
		variant?: 'solid' | 'accent' | 'quiet' | 'danger';
		children: Snippet;
	} & HTMLButtonAttributes;

	let { variant = 'quiet', type = 'button', class: className, children, ...rest }: Props = $props();

	const variants = {
		solid: 'bg-solid text-on-solid enabled:hover:opacity-90',
		accent: 'bg-accent text-on-accent enabled:hover:brightness-110',
		quiet: 'bg-fill text-ink enabled:hover:brightness-95',
		danger: 'bg-fill text-danger enabled:hover:brightness-95'
	};
</script>

<button
	{type}
	class={[
		'flex h-11 cursor-pointer items-center justify-center gap-2 rounded-xl px-[17px] font-semibold whitespace-nowrap disabled:cursor-default disabled:opacity-55 desk:h-10',
		variants[variant],
		className
	]}
	{...rest}
>
	{@render children()}
</button>
