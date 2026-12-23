<script lang="ts">
	import '../app.css';
	import Segments from './Segments.svelte';

	let { onchange }: { onchange: (value: string) => void } = $props();
	let value = $state('auto');
</script>

<div class="p-6">
	<Segments
		wide
		label="Miejsce"
		options={[
			{ value: 'auto', label: 'Auto' },
			{ value: 'r2', label: 'R2' },
			{ value: 'rustfs', label: 'RustFS' }
		]}
		{value}
		onchange={(next) => {
			value = next;
			onchange(next);
		}}
	/>
</div>
