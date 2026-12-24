<script lang="ts">
	import { Code, ConnectError } from '@connectrpc/connect';
	import { createQuery, useQueryClient } from '@tanstack/svelte-query';
	import { isMissingFromHistory } from '#lib/admin-request.js';
	import { storageErrorMessage } from '#lib/storage-error.js';
	import { getAccount } from '../../auth/session.svelte.js';
	import {
		publishFlags,
		publishPolicy,
		restoreFlags,
		restorePolicy,
		usersOptions,
		type Application,
		type Flags,
		type Policy
	} from '../../data/admin.js';
	import { keys } from '../../data/keys.js';
	import Button from '../../ui/Button.svelte';
	import Dialog from '../../ui/Dialog.svelte';
	import Field from '../../ui/Field.svelte';
	import { getToasts } from '../../ui/toast.svelte.js';
	import { describeFlags, describePolicy, FLAGS, mergeHistory, modeOf, MODES, sameFlags, samePolicy, type Change } from './labels.js';

	let { data }: { data: Application } = $props();

	/** What waits for the person's yes. It keeps the version they saw, also when a newer one loads meanwhile. */
	type Pending = { title: string; what: string; effect: string; run: () => Promise<unknown> };

	const HISTORY_STEP = 10;
	/** The server counts bytes, and a Polish letter takes two. */
	const MESSAGE_BYTES = 500;

	const client = useQueryClient();
	const account = getAccount();
	const toasts = getToasts();
	const id = $props.id();
	const time = new Intl.DateTimeFormat('pl-PL', { dateStyle: 'medium', timeStyle: 'short' });

	// A version from someone else replaces unsaved choices, so nobody publishes over a change they have not seen.
	let mode = $derived(data.policy.payload.mode);
	let message = $derived(data.policy.payload.maintenanceMessage ?? '');
	let flags = $derived<Flags>({ ...data.flags.flags });

	const policy = $derived<Policy>({ mode, maintenanceMessage: message.trim() || null });
	const tooLong = $derived(new TextEncoder().encode(message.trim()).length > MESSAGE_BYTES);
	const policyChanged = $derived(!samePolicy(policy, data.policy.payload));
	const flagsChanged = $derived(!sameFlags(flags, data.flags.flags));

	const users = createQuery(() => usersOptions(account));
	const history = $derived(mergeHistory(data.policyHistory, data.flagsHistory));
	let shown = $state(HISTORY_STEP);

	let pending = $state.raw<Pending>();
	let busy = $state(false);
	let error = $state('');

	/** Nothing when the list of people did not load; the change itself matters more. */
	function author(actorId: string): string {
		const user = users.data?.find(({ userId }) => userId === actorId);
		return user ? user.fullName || user.email : '';
	}

	function canRestore({ kind, entry }: Change): boolean {
		return kind === 'policy'
			? entry.revision < data.policy.revision && !samePolicy(entry.payload, data.policy.payload)
			: entry.revision < data.flags.revision && !sameFlags(entry.flags, data.flags.flags);
	}

	function ask(next: Pending) {
		error = '';
		pending = next;
	}

	function askPolicy(event: SubmitEvent) {
		event.preventDefault();
		if (!policyChanged || tooLong) return;
		const [next, { revision }] = [policy, data.policy];
		ask({
			title: 'Zmienić tryb u wszystkich?',
			what: describePolicy(next),
			effect: modeOf(next).effect,
			run: () => publishPolicy(next, revision)
		});
	}

	function askFlags(event: SubmitEvent) {
		event.preventDefault();
		if (!flagsChanged) return;
		const [next, { revision }] = [{ ...flags }, data.flags];
		ask({
			title: 'Zmienić funkcje u wszystkich?',
			what: describeFlags(next),
			effect: 'Wyłączona funkcja zniknie z aplikacji.',
			run: () => publishFlags(next, revision)
		});
	}

	function askRestore(change: Change) {
		const target = change.entry.revision;
		if (change.kind === 'policy') {
			const { revision } = data.policy;
			ask({
				title: 'Przywrócić ten tryb u wszystkich?',
				what: describePolicy(change.entry.payload),
				effect: modeOf(change.entry.payload).effect,
				run: () => restorePolicy(target, revision)
			});
		} else {
			const { revision } = data.flags;
			ask({
				title: 'Przywrócić te funkcje u wszystkich?',
				what: describeFlags(change.entry.flags),
				effect: 'Wyłączona funkcja zniknie z aplikacji.',
				run: () => restoreFlags(target, revision)
			});
		}
	}

	async function confirm() {
		if (busy || !pending) return;
		busy = true;
		try {
			await pending.run();
			toasts.show('Zmieniono u wszystkich');
		} catch (cause) {
			if (isMissingFromHistory(cause)) toasts.show('Zmieniono u wszystkich, ale bez wpisu w historii');
			else if (cause instanceof ConnectError && cause.code === Code.Aborted)
				error = 'Ktoś zmienił ustawienia w międzyczasie. Widzisz aktualne; sprawdź je przed kolejną zmianą.';
			else if (cause instanceof ConnectError && cause.code === Code.NotFound) error = 'Tej wersji nie da się już przywrócić.';
			else error = storageErrorMessage(cause);
		}
		await client.invalidateQueries({ queryKey: keys.application(account) });
		pending = undefined;
		busy = false;
	}
</script>

{#if error}<p role="alert" class="max-w-[62ch] pt-5 text-danger desk:px-2.5 desk:pt-2">{error}</p>{/if}

<form onsubmit={askPolicy} class="pt-5 desk:px-2.5 desk:pt-2">
	<fieldset class="min-w-0">
		<legend class="text-[1.0625rem] font-semibold">Tryb pracy</legend>
		<p class="mt-1 mb-2 max-w-[62ch] leading-normal text-muted">Działa u wszystkich, którzy mają aplikację na telefonie.</p>
		{#each MODES as option (option.mode)}
			<label class="flex max-w-[62ch] cursor-pointer items-start gap-3 py-2.5">
				<input type="radio" name="{id}-mode" value={option.mode} bind:group={mode} class="mt-0.5 size-5 shrink-0 accent-accent" />
				<span>
					<span class="block font-medium">{option.name}</span>
					<span class="block text-sm leading-normal text-muted">{option.effect}</span>
				</span>
			</label>
		{/each}
	</fieldset>
	{#if mode === 'maintenance' || message}
		<Field
			label="Komunikat w aplikacji (opcjonalnie)"
			size="compact"
			autocomplete="off"
			class="mt-3 max-w-[62ch]"
			error={tooLong ? 'Komunikat jest za długi. Skróć go.' : undefined}
			bind:value={message}
		/>
	{/if}
	<Button type="submit" variant="solid" class="mt-4 w-full desk:w-auto" disabled={busy || !policyChanged || tooLong}>Zmień tryb</Button>
</form>

<form onsubmit={askFlags} class="pt-10 desk:px-2.5">
	<fieldset class="min-w-0">
		<legend class="text-[1.0625rem] font-semibold">Dodatkowe funkcje</legend>
		<p class="mt-1 mb-2 max-w-[62ch] leading-normal text-muted">Wyłączona funkcja znika z aplikacji u wszystkich.</p>
		{#each FLAGS as { flag, name, about } (flag)}
			<label class="flex max-w-[62ch] cursor-pointer items-start gap-3 py-2.5">
				<input
					type="checkbox"
					bind:checked={() => flags[flag], (on) => (flags = { ...flags, [flag]: on })}
					class="mt-0.5 size-5 shrink-0 accent-accent"
				/>
				<span>
					<span class="block font-medium">{name}</span>
					<span class="block text-sm leading-normal text-muted">{about}</span>
				</span>
			</label>
		{/each}
	</fieldset>
	<Button type="submit" variant="solid" class="mt-4 w-full desk:w-auto" disabled={busy || !flagsChanged}>Zmień funkcje</Button>
</form>

<section class="pt-10 desk:px-2.5" aria-labelledby="{id}-history">
	<h2 id="{id}-history" class="text-[1.0625rem] font-semibold">Historia zmian</h2>
	{#if history.length}
		<ul class="mt-2 max-w-[760px]">
			{#each history.slice(0, shown) as change (change.entry.id)}
				{const who = $derived(author(change.entry.actorId))}
				<li class="flex min-h-[60px] items-center gap-3 border-b border-line py-2">
					<div class="min-w-0 grow">
						<p class="wrap-anywhere">
							{change.kind === 'policy' ? describePolicy(change.entry.payload) : describeFlags(change.entry.flags)}
						</p>
						<p class="text-sm wrap-anywhere text-muted">
							{time.format(new Date(change.entry.createdAt))}{who ? `, ${who}` : ''}
						</p>
					</div>
					{#if canRestore(change)}
						<Button variant="outline" class="shrink-0" disabled={busy} onclick={() => askRestore(change)}>Przywróć</Button>
					{/if}
				</li>
			{/each}
		</ul>
		{#if history.length > shown}
			<Button class="mt-4" onclick={() => (shown += HISTORY_STEP)}>Pokaż starsze</Button>
		{/if}
	{:else}
		<p class="mt-1 text-muted">Nikt jeszcze nic nie zmienił.</p>
	{/if}
</section>

{#if pending}
	<Dialog bind:open={() => true, (open) => open || busy || (pending = undefined)} title={pending.title}>
		<div class="-mt-2.5 grid gap-2.5 text-muted wrap-anywhere">
			<p class="text-ink">{pending.what}</p>
			{#if pending.effect}<p>{pending.effect}</p>{/if}
		</div>
		{#snippet footer()}
			<Button variant="outline" disabled={busy} onclick={() => (pending = undefined)}>Anuluj</Button>
			<Button variant="solid" disabled={busy} onclick={confirm}>Zmień u wszystkich</Button>
		{/snippet}
	</Dialog>
{/if}
