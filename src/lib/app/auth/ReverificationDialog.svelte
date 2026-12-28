<script lang="ts">
	import { Key } from 'phosphor-svelte';
	import { onMount, untrack } from 'svelte';
	import { getPasskeyEnvironment } from '#lib/passkey-environment.js';
	import Button from '../ui/Button.svelte';
	import Dialog from '../ui/Dialog.svelte';
	import Field from '../ui/Field.svelte';
	import Skeleton from '../ui/Skeleton.svelte';
	import { Reverification, SIGN_IN_AGAIN } from './reverification.svelte.js';
	import { getAppSession } from './session.svelte.js';

	type Props = {
		/** Why the page asks. */
		reason: string;
		/** The button that confirms, e.g. what happens next. */
		action: string;
		onconfirm: () => void;
		onclose: () => void;
	};
	let { reason, action, onconfirm, onclose }: Props = $props();

	const id = $props.id();
	const { clerk } = getAppSession();
	const flow = untrack(() => clerk?.session && new Reverification(clerk.session, onconfirm));
	const passkeys = getPasskeyEnvironment(window.isSecureContext, typeof window.PublicKeyCredential === 'function') === null;
	const passkey = $derived(passkeys && flow?.passkey);
	let password = $state('');

	onMount(() => void flow?.start());

	function submit(event: SubmitEvent) {
		event.preventDefault();
		void flow?.submitPassword(password);
	}

	const focus = (input: HTMLInputElement) => input.focus();
</script>

<Dialog bind:open={() => true, (open) => open || onclose()} title="Potwierdź, że to Ty">
	<div class="-mt-2.5 grid gap-4">
		<p class="leading-normal text-muted">{reason}</p>
		{#if flow?.ready}
			{#if flow.password}
				<form {id} novalidate onsubmit={submit}>
					<Field
						label="Hasło"
						type="password"
						name="password"
						autocomplete="current-password"
						bind:value={password}
						{@attach focus}
					/>
				</form>
			{/if}
			{#if passkey}
				<Button variant="outline" size="large" disabled={flow.busy} onclick={() => flow.usePasskey()}>
					<Key size={19} weight="bold" class="mr-1 text-muted" aria-hidden="true" />
					Użyj klucza dostępu
				</Button>
			{/if}
			{#if !flow.password && !passkey}<p>{SIGN_IN_AGAIN}</p>{/if}
		{:else if flow && !flow.error}
			<Skeleton label="Wczytuję"><div class="h-12 rounded-2xl bg-fill"></div></Skeleton>
		{/if}
		{#if flow?.error}<p role="alert" class="text-sm text-danger">{flow.error}</p>{/if}
	</div>
	{#snippet footer()}
		<Button variant="outline" onclick={onclose}>Anuluj</Button>
		{#if flow?.ready && flow.password}
			<Button type="submit" form={id} variant="solid" disabled={flow.busy || !password}>{action}</Button>
		{:else if flow?.error && !flow.ready}
			<Button variant="solid" disabled={flow.busy} onclick={() => flow.start()}>Spróbuj ponownie</Button>
		{/if}
	{/snippet}
</Dialog>
