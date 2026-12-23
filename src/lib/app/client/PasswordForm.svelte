<script lang="ts">
	import { tick } from 'svelte';
	import { unlock } from '../../../routes/s/[address]/share.remote.js';
	import Button from '../ui/Button.svelte';
	import Field from '../ui/Field.svelte';

	let { address }: { address: string } = $props();

	let password = $state('');
	/** The answer may never come; the form says so itself then. */
	let lost = $state(false);

	/** The name ties the field to the remote form; the value stays here, so it can be cleared. */
	const { name, type } = unlock.fields._password.as('password');
	const error = $derived(
		lost ? 'Brak połączenia. Spróbuj ponownie.' : unlock.fields._password.issues()?.[0].message
	);
</script>

<form
	{...unlock.enhance(async (form) => {
		lost = false;
		try {
			const opened = await form.submit();
			password = '';
			await tick();
			// The field is gone, so the keyboard and the screen reader go on from the title.
			if (opened) document.querySelector('h1')?.focus();
		} catch {
			lost = true;
		}
	})}
	class="mt-6"
>
	<input {...unlock.fields.address.as('hidden', address)} />
	<Field
		label="Hasło"
		{name}
		{type}
		autocomplete="current-password"
		required
		maxlength={256}
		{error}
		bind:value={password}
	/>
	<Button type="submit" variant={password ? 'accent' : 'quiet'} size="large" class="mt-3.5 text-base" disabled={!password || unlock.pending > 0}>
		{unlock.pending ? 'Otwieram' : 'Otwórz'}
	</Button>
</form>
