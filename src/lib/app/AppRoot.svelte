<script lang="ts">
	import { QueryClientProvider } from '@tanstack/svelte-query';
	import { onMount, type Snippet } from 'svelte';
	import { AppSession, setAppSession } from './auth/session.svelte.js';
	import SignIn from './auth/SignIn.svelte';
	import { createAppQueryClient } from './data/client.js';
	import Button from './ui/Button.svelte';
	import Logo from './ui/Logo.svelte';

	let { children }: { children: Snippet } = $props();

	const queryClient = createAppQueryClient();
	const session = new AppSession(() => {
		void queryClient.cancelQueries();
		queryClient.clear();
	});
	setAppSession(session);

	onMount(() => {
		void session.start();
		return () => session.dispose();
	});
</script>

{#snippet notice(title: string, text: string, action: string, run: () => void)}
	<main class="flex min-h-dvh flex-col items-start gap-4 bg-canvas px-6 py-9 desk:mx-auto desk:w-[460px] desk:justify-center">
		<Logo />
		<h1 class="mt-4 text-[1.5625rem] leading-[1.2] font-semibold tracking-[-0.015em]">{title}</h1>
		<p class="text-base leading-normal wrap-anywhere text-muted">{text}</p>
		<Button variant="accent" onclick={run}>{action}</Button>
	</main>
{/snippet}

{#if session.account}
	<QueryClientProvider client={queryClient}>
		{#key session.account}
			{@render children()}
		{/key}
	</QueryClientProvider>
{:else if session.status === 'signed-out' && session.clerk}
	<SignIn clerk={session.clerk} />
{:else if session.status === 'pending'}
	{@render notice('Jeszcze jeden krok', session.message, 'Wyloguj', () => session.signOut())}
{:else if session.status === 'error'}
	{@render notice('Nie udało się zalogować', session.message, 'Spróbuj ponownie', () => location.reload())}
{:else}
	<p role="status" class="grid min-h-dvh place-items-center text-muted">Wczytuję…</p>
{/if}
