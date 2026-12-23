<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { getFolder, getShare, visit } from '../../../routes/s/[address]/share.remote.js';
	import Toast from '../ui/Toast.svelte';
	import { Toasts } from '../ui/toast.svelte.js';
	import { shareHref } from './address.js';
	import ClientFile from './ClientFile.svelte';
	import ClientFolder from './ClientFolder.svelte';
	import ClosedLink from './ClosedLink.svelte';

	type Props = {
		address: string;
		/** The open folder and file of a shared folder. */
		folderId?: string;
		fileId?: string;
	};
	let { address, folderId, fileId }: Props = $props();

	const toasts = new Toasts();
	const onstart = () => toasts.show('Pobieranie');

	const share = $derived(await getShare({ address }));
	const folder = $derived(share.state === 'folder' ? await getFolder({ address, folder: folderId }) : undefined);
	const file = $derived(share.state === 'folder' && fileId ? await getShare({ address, file: fileId }) : share);
	/** The first thing that stands in the way. */
	const closed = $derived(
		[share, folder, file].flatMap((part) =>
			part?.state === 'gone' || part?.state === 'locked' || part?.state === 'unavailable' ? part.state : []
		)[0]
	);

	/** From the open folder up to the shared one; the file, if open, lies in the first of them. */
	const above = $derived.by(() => {
		if (folder?.state !== 'folder') return;
		const up = folder.path.length - (fileId ? 1 : 2);
		return up < 0
			? undefined
			: { name: folder.path[up].name, href: shareHref(address, up ? { folder: folder.path[up].id } : {}) };
	});

	async function renew() {
		const query = getShare({ address, file: share.state === 'folder' ? fileId : undefined });
		await query.refresh();
		const answer = await query;
		return answer.state === 'file' ? answer.preview : null;
	}

	onMount(() => {
		void visit({ address, viewId: crypto.randomUUID() }).catch(() => {});
	});

	function onkeydown(event: KeyboardEvent) {
		if (event.key !== 'Escape' || event.defaultPrevented || !above || document.querySelector('[role="dialog"]')) return;
		void goto(above.href);
	}
</script>

<svelte:window {onkeydown} />

{#if closed}
	<ClosedLink {address} state={closed} />
{:else if file.state === 'file'}
	{#key fileId}<ClientFile {address} {file} id={fileId} back={above} {renew} {onstart} />{/key}
{:else if folder?.state === 'folder'}
	{#key folderId}<ClientFolder {address} id={folderId} {folder} back={above} {onstart} />{/key}
{/if}
<Toast {toasts} class="desk:left-[380px]" />
