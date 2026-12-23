<script lang="ts">
	import { getAppSession } from '../auth/session.svelte.js';
	import Button from '../ui/Button.svelte';

	/** The server shows quotes to one organization only; `retry` asks it again after the choice. */
	let { retry }: { retry: () => unknown } = $props();

	const session = getAppSession();
	let busy = $state(false);
	let failed = $state(false);

	async function choose(id: string) {
		busy = true;
		failed = false;
		try {
			await session.selectOrganization(id);
			await retry();
		} catch {
			failed = true;
		} finally {
			busy = false;
		}
	}
</script>

<div role="alert" class="flex flex-col items-start gap-4 py-8 desk:px-2.5">
	<p class="max-w-[62ch] leading-normal text-muted">
		{#if session.organizations.length}
			Wyceny widzi tylko organizacja, która je prowadzi. Wybierz swoją.
		{:else}
			To konto nie należy do organizacji, która prowadzi wyceny. Napisz do administratora.
		{/if}
	</p>
	{#if failed}<p class="text-danger">Nie udało się wybrać organizacji. Spróbuj ponownie.</p>{/if}
	<div class="flex flex-wrap gap-2">
		{#each session.organizations as { id, name } (id)}
			<Button disabled={busy} onclick={() => choose(id)}>Wybierz {name}</Button>
		{/each}
	</div>
</div>
