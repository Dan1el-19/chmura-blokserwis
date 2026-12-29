<script lang="ts">
	import { Lightning } from 'phosphor-svelte';
	import type { ClassValue } from 'svelte/elements';

	/** `ready` promises the way to the server in the home network for the next files, otherwise files are going there now. */
	let { ready = false, class: className }: { ready?: boolean; class?: ClassValue } = $props();
</script>

<span
	title={ready ? 'Nowe pliki pójdą prosto na serwer w sieci domowej' : 'Plik idzie prosto na serwer w sieci domowej'}
	class={['inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold whitespace-nowrap text-focus', className ?? 'bg-selection']}
>
	<Lightning size={12} weight="fill" aria-hidden="true" />
	{ready ? 'Direct-Ready' : 'Direct'}
</span>
