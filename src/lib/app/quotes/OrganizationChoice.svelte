<script lang="ts">
	import { getAppSession } from '../auth/session.svelte.js';
	import Button from '../ui/Button.svelte';

	type Props = {
		/** Asks the server again after the choice. */
		retry: () => unknown;
		/** Why an organization is needed. */
		reason?: string;
		/** Said when the person belongs to none. */
		none?: string;
	};
	/** The server answers one organization only. */
	let {
		retry,
		reason = 'Wyceny widzi tylko organizacja, która je prowadzi. Wybierz swoją.',
		none = 'To konto nie należy do organizacji, która prowadzi wyceny. Napisz do administratora.'
	}: Props = $props();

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
		{session.organizations.length ? reason : none}
	</p>
	{#if failed}<p class="text-danger">Nie udało się wybrać organizacji. Spróbuj ponownie.</p>{/if}
	<div class="flex flex-wrap gap-2">
		{#each session.organizations as { id, name } (id)}
			<Button disabled={busy} onclick={() => choose(id)}>Wybierz {name}</Button>
		{/each}
	</div>
</div>
