<script lang="ts">
	import type { Clerk } from '@clerk/clerk-js';
	import { Key } from 'phosphor-svelte';
	import { onMount, untrack } from 'svelte';
	import { replaceState } from '$app/navigation';
	import { page } from '$app/state';
	import { getPasskeyEnvironment } from '#lib/passkey-environment.js';
	import Button from '../ui/Button.svelte';
	import Field from '../ui/Field.svelte';
	import FileIcon from '../ui/FileIcon.svelte';
	import Logo from '../ui/Logo.svelte';
	import google from './google.svg';
	import { GOOGLE_FAILED, SignInFlow } from './sign-in.svelte.js';

	let { clerk }: { clerk: Clerk } = $props();

	const flow = untrack(() => new SignInFlow(clerk));
	const passkeys =
		getPasskeyEnvironment(window.isSecureContext, typeof window.PublicKeyCredential === 'function') === null;
	let password = $state('');
	let code = $state('');
	let newPassword = $state('');

	onMount(() => {
		if (page.url.searchParams.get('logowanie') !== 'google') return;
		flow.error = GOOGLE_FAILED;
		const url = new URL(page.url.href);
		url.searchParams.delete('logowanie');
		// Without this, the message would return after every later sign-out.
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- the current address, already resolved
		void replaceState(url.pathname + url.search, page.state);
	});

	function submitPassword(event: SubmitEvent) {
		event.preventDefault();
		void flow.submitPassword(password);
	}

	function submitCode(event: SubmitEvent) {
		event.preventDefault();
		void flow.submitCode(code, newPassword);
	}

	function leaveCodeStep() {
		code = newPassword = '';
		flow.back();
	}

	const focus = (input: HTMLInputElement) => input.focus();
	const heading = 'text-[1.5625rem] leading-[1.2] font-semibold tracking-[-0.015em] desk:text-[1.625rem]';
	const link =
		'-mx-2 h-11 cursor-pointer rounded-lg px-2 font-medium text-accent hover:underline disabled:cursor-default disabled:opacity-55 dark:text-focus';
</script>

{#snippet message()}
	{#if flow.error}
		<p role="alert" class="mt-3 text-sm text-danger">{flow.error}</p>
	{/if}
{/snippet}

<div class="flex min-h-dvh flex-col bg-panel desk:flex-row">
	<div class="flex grow flex-col desk:w-[380px] desk:grow-0 desk:border-r desk:border-line">
		<header
			class="flex h-[54px] items-start px-5 pt-3 desk:h-[120px] desk:px-8 desk:pt-[26px]"
		>
			<Logo />
		</header>
		<main
			class="grow rounded-t-[26px] bg-canvas px-6 pt-9 pb-8 desk:rounded-none desk:bg-panel desk:px-8 desk:pt-0"
		>
			{#if flow.step === 'password'}
				<h1 class={heading}>Zaloguj się</h1>
				<form novalidate onsubmit={submitPassword} class="mt-6">
					<Field label="E-mail" type="email" name="email" autocomplete="username webauthn" bind:value={flow.email} />
					<Field
						label="Hasło"
						type="password"
						name="password"
						autocomplete="current-password"
						class="mt-4"
						bind:value={password}
					/>
					{@render message()}
					<Button type="submit" variant="accent" size="large" class="mt-[18px] text-base" disabled={flow.busy}>
						{flow.busy ? 'Loguję' : 'Zaloguj się'}
					</Button>
				</form>
				<div class="mt-1.5 flex justify-center">
					<button type="button" class={link} disabled={flow.busy} onclick={() => flow.startReset()}>
						Nie pamiętam hasła
					</button>
				</div>
				<div class="mt-2 grid gap-2.5 border-t border-line pt-[22px]">
					<Button
						variant="outline"
						size="large"
						disabled={flow.busy}
						onclick={() => flow.google(page.url.pathname + page.url.search)}
					>
						<img src={google} alt="" width="19" height="19" class="mr-1" />
						Zaloguj przez Google
					</Button>
					{#if passkeys}
						<Button variant="outline" size="large" disabled={flow.busy} onclick={() => flow.passkey()}>
							<Key size={19} weight="bold" class="mr-1 text-muted" aria-hidden="true" />
							Użyj klucza dostępu
						</Button>
					{/if}
				</div>
			{:else}
				<h1 class={heading}>{flow.step === 'code' ? 'Sprawdź pocztę' : 'Ustaw nowe hasło'}</h1>
				<p class="mt-2.5 text-base leading-normal wrap-anywhere text-muted">
					{#if flow.step === 'code'}Pierwszy raz logujesz się na tym urządzeniu.{/if}
					Wysłaliśmy kod na {flow.email.trim()}.
				</p>
				<form novalidate onsubmit={submitCode} class="mt-6">
					<Field
						label="Kod z wiadomości"
						name="code"
						inputmode="numeric"
						autocomplete="one-time-code"
						bind:value={code}
						{@attach focus}
					/>
					{#if flow.step === 'reset'}
						<Field
							label="Nowe hasło"
							type="password"
							name="new-password"
							autocomplete="new-password"
							class="mt-4"
							bind:value={newPassword}
						/>
					{/if}
					{@render message()}
					<p role="status" class={flow.notice && 'mt-3 text-sm text-muted'}>{flow.notice}</p>
					<Button type="submit" variant="accent" size="large" class="mt-[18px] text-base" disabled={flow.busy}>
						{flow.busy ? 'Loguję' : flow.step === 'code' ? 'Potwierdź' : 'Zapisz i zaloguj'}
					</Button>
				</form>
				<div class="mt-2 flex justify-between">
					<button type="button" class={link} disabled={flow.busy} onclick={leaveCodeStep}>Wróć</button>
					<button type="button" class={link} disabled={flow.busy} onclick={() => flow.resendCode()}>
						Wyślij nowy kod
					</button>
				</div>
			{/if}
		</main>
	</div>
	<div aria-hidden="true" class="hidden grow place-items-center overflow-hidden bg-canvas desk:grid">
		<div class="relative h-[345px] w-[460px]">
			<svg viewBox="0 0 32 24" class="size-full text-folder/17">
				<path
					fill="currentColor"
					d="M23.07 5.03C21.6 2.05 18.54 0 15 0 10.25 0 6.37 3.68 6.03 8.35 2.54 9.34 0 12.39 0 16c0 4.26 3.54 7.73 8 7.98h14c5.25 0 10-4.25 10-9.5 0-5.06-3.95-9.18-8.93-9.45z"
				/>
			</svg>
			<div class="absolute top-[118px] left-[108px] -rotate-10"><FileIcon name="oferta.pdf" folder={false} size={112} /></div>
			<div class="absolute top-[112px] left-[222px] rotate-9"><FileIcon name="rzut.dwg" folder={false} size={108} /></div>
			<div class="absolute top-[168px] left-[154px]"><FileIcon name="" folder size={152} /></div>
		</div>
	</div>
</div>
