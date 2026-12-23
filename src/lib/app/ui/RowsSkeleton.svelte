<script lang="ts">
	import Skeleton from './Skeleton.svelte';

	/** Rows of the same height, at the same place, as in the list that is loading, so nothing jumps when it comes. */
	let { kind, label }: { kind: 'files' | 'trash' | 'quotes'; label: string } = $props();

	const HEADS = {
		files: 'h-11 desk:h-[82px] desk:border-b',
		trash: 'h-[46px] desk:h-[43px] desk:border-b',
		quotes: 'h-0 desk:h-10 desk:border-b'
	};
	const ROWS = { files: 'h-[60px] desk:h-11', trash: 'h-[62px] desk:h-12', quotes: 'h-[68px] desk:h-12' };
	/** Widths of names, so the rows do not look like a table of equal cells. */
	const NAMES = ['58%', '40%', '66%', '48%', '34%', '61%', '44%', '52%'];
</script>

<Skeleton {label} class="-mx-2.5 desk:mx-0">
	<div class={['border-line', HEADS[kind]]}></div>
	{#each NAMES as width (width)}
		<div class={['flex items-center gap-3 border-b border-line px-2.5', ROWS[kind]]}>
			<div class="size-7 shrink-0 rounded-lg bg-fill desk:mx-1.5 desk:size-[22px] desk:rounded-md"></div>
			<div class="flex grow flex-col gap-2">
				<div class="h-3.5 rounded-full bg-fill desk:max-w-[420px]" style:width></div>
				<div class="h-2.5 w-24 rounded-full bg-fill desk:hidden"></div>
			</div>
			<div class="hidden h-3 w-20 rounded-full bg-fill desk:block"></div>
		</div>
	{/each}
</Skeleton>
