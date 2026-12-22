<script lang="ts">
	import { useQueryClient } from '@tanstack/svelte-query';
	import { onDestroy, type Snippet } from 'svelte';
	import { getAccount } from './auth/session.svelte.js';
	import { setTransfers, Transfers } from './data/transfers.svelte.js';
	import { setShareActions, ShareActions } from './data/share-actions.js';
	import { Changes, setChanges, type Target } from './data/changes.svelte.js';
	import { Drag, filesFrom, setDrag } from './files/drag.svelte.js';
	import { LimitsDraft, setLimitsDraft } from './settings/limits.svelte.js';
	import { PageTitle, setPageTitle } from './shell/title.svelte.js';
	import Toast from './ui/Toast.svelte';
	import { setToasts, Toasts } from './ui/toast.svelte.js';

	/** What one signed-in person has open across all views; rebuilt for every account. */
	let { children }: { children: Snippet } = $props();

	setPageTitle(new PageTitle());
	setLimitsDraft(new LimitsDraft());
	const toasts = new Toasts();
	setToasts(toasts);
	const client = useQueryClient();
	const changes = setChanges(new Changes(client, getAccount(), toasts));
	setShareActions(new ShareActions(client, getAccount()));
	const transfers = setTransfers(new Transfers(client, getAccount(), toasts));
	onDestroy(() => transfers.dispose());

	function upload(dropped: DataTransfer, target: Target) {
		const { files, folders } = filesFrom(dropped);
		if (folders) toasts.show('Przeciągnij pliki, nie folder.');
		void transfers.add(files, target);
	}
	setDrag(new Drag((entries, target) => void changes.move(entries, target), upload));

	/** The browser asks before it closes a page that is still sending files. */
	function onbeforeunload(event: BeforeUnloadEvent) {
		if (transfers.unsafeToClose) event.preventDefault();
	}
</script>

<svelte:window {onbeforeunload} />

{@render children()}
<Toast {toasts} />
