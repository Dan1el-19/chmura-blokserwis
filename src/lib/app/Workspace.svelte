<script lang="ts">
	import { useQueryClient } from '@tanstack/svelte-query';
	import type { Snippet } from 'svelte';
	import { getAccount } from './auth/session.svelte.js';
	import { Changes, setChanges } from './data/changes.svelte.js';
	import { Drag, setDrag } from './files/drag.svelte.js';
	import { PageTitle, setPageTitle } from './shell/title.svelte.js';
	import Toast from './ui/Toast.svelte';
	import { setToasts, Toasts } from './ui/toast.svelte.js';

	/** What one signed-in person has open across all views; rebuilt for every account. */
	let { children }: { children: Snippet } = $props();

	setPageTitle(new PageTitle());
	const toasts = new Toasts();
	setToasts(toasts);
	const changes = setChanges(new Changes(useQueryClient(), getAccount(), toasts));
	setDrag(new Drag((entries, target) => void changes.move(entries, target)));
</script>

{@render children()}
<Toast {toasts} />
