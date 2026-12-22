<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { trashHref, trashView, VIEWS } from '../paths.js';
	import PageHeading from '../shell/PageHeading.svelte';
	import Segments from '../ui/Segments.svelte';

	const view = $derived(trashView(page.url));
</script>

<PageHeading name="Kosz" />

<Segments
	label="Miejsce"
	options={VIEWS.map((item) => ({ value: item.view, label: item.label }))}
	value={view}
	onchange={(next) => void goto(trashHref(next), { replace: true, reset: false })}
/>
