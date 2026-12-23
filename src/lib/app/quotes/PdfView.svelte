<script lang="ts">
	import PdfPreview from '../files/PdfPreview.svelte';
	import Button from '../ui/Button.svelte';

	type Props = {
		name: string;
		bytes: Uint8Array;
		/** The first page is on the screen. */
		onshown?: (bytes: Uint8Array) => void;
		onfailed?: (bytes: Uint8Array) => void;
	};
	let { name, bytes, onshown, onfailed }: Props = $props();

	let failed = $state.raw<Uint8Array>();
</script>

{#if failed === bytes}
	<div role="alert" class="flex flex-col items-start gap-3 py-5">
		<p class="text-danger">Nie udało się wyświetlić PDF.</p>
		<Button onclick={() => (failed = undefined)}>Spróbuj ponownie</Button>
	</div>
{:else}
	{#key bytes}
		<PdfPreview
			{name}
			source={bytes}
			onshown={() => onshown?.(bytes)}
			onunsupported={() => {
				failed = bytes;
				onfailed?.(bytes);
			}}
		/>
	{/key}
{/if}
