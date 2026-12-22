<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { Attachment } from 'svelte/attachments';

	type Props = {
		href: string;
		/** `true` when something inside the view is open instead of the view itself. */
		current: 'page' | 'true' | false;
		phone?: boolean;
		/** Lets files be dropped on the link. */
		drop?: Attachment<HTMLElement>;
		children: Snippet;
	};
	let { href, current, phone = false, drop, children }: Props = $props();
</script>

<a
	{href}
	aria-current={current || undefined}
	class={[
		'nav-item',
		phone && 'nav-item-phone',
		current && 'font-semibold text-ink [&>svg]:text-folder',
		(current === 'page' || (current && phone)) && 'bg-fill',
		'data-over:bg-selection'
	]}
	{@attach drop}
>
	{@render children()}
</a>
