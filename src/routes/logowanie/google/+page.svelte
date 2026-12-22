<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { PUBLIC_CLERK_PUBLISHABLE_KEY } from '$app/env/public';
	import { page } from '$app/state';
	import { loadClerk } from '#lib/app/auth/clerk.js';
	import { safeReturnPath } from '#lib/app/auth/sign-in.svelte.js';

	const failed = resolve('?logowanie=google');

	onMount(async () => {
		try {
			const clerk = await loadClerk(PUBLIC_CLERK_PUBLISHABLE_KEY);
			await clerk.handleRedirectCallback({
				transferable: false,
				signInForceRedirectUrl: safeReturnPath(page.url.searchParams.get('powrot')),
				signInUrl: failed,
				// Clerk opens its own hosted page for every address left out here.
				signUpUrl: failed,
				firstFactorUrl: failed,
				secondFactorUrl: failed,
				resetPasswordUrl: failed,
				signInProtectCheckUrl: failed
			});
		} catch {
			await goto(failed, { replaceState: true });
		}
	});
</script>

<p role="status" class="grid min-h-dvh place-items-center text-muted">Loguję…</p>
