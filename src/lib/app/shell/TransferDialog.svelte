<script lang="ts">
	import type { UploadTask } from '#lib/upload-manager.svelte.js';
	import { getTransfers } from '../data/transfers.svelte.js';
	import Button from '../ui/Button.svelte';
	import Dialog from '../ui/Dialog.svelte';
	import Leaving from '../ui/Leaving.svelte';
	import FileIcon from '../ui/FileIcon.svelte';
	import ConflictDialog from './ConflictDialog.svelte';
	import DirectBadge from '../ui/DirectBadge.svelte';
	import { phaseText, sendingOf } from './transfer-text.js';

	const transfers = getTransfers();
	const { manager } = transfers;

	/** The last decision put off; that file waits on the list until it is opened from there. */
	let postponed = $state<string[]>([]);
	const conflict = $derived(
		manager.tasks.find((task) => task.phase === 'conflict' && !postponed.includes(task.id))
	);
	const finished = $derived(manager.tasks.some((task) => ['done', 'cancelled', 'error'].includes(task.phase)));

	const canPause = (task: UploadTask) =>
		task.multipartLocalId !== undefined && ['queued', 'uploading', 'retrying'].includes(task.phase);
	const canResume = (task: UploadTask) =>
		task.multipartLocalId !== undefined && task.file !== undefined && ['paused', 'error'].includes(task.phase);
	const needsFile = (task: UploadTask) =>
		task.phase === 'needsFile' || (task.phase === 'paused' && task.file === undefined);
	const canCancel = (task: UploadTask) =>
		!['done', 'cancelled'].includes(task.phase) && (task.phase !== 'error' || task.multipartLocalId !== undefined);

	const small = 'min-h-11 cursor-pointer rounded-lg px-2.5 text-sm font-medium hover:bg-fill desk:min-h-9';
</script>

<Dialog bind:open={transfers.open} title="Przesyłanie plików">
	{#if manager.tasks.length}
		<ul class="-mx-1 max-h-[55dvh] overflow-y-auto px-1">
			{#each manager.tasks as task (task.id)}
				{const sending = $derived(sendingOf(transfers, task))}
				<li class="flex items-start gap-3 border-b border-line py-2.5">
					<FileIcon name={task.name} folder={false} />
					<div class="min-w-0 grow">
						<div class="truncate font-medium" title={task.name}>{task.name}</div>
						<div class="flex flex-wrap items-center gap-x-2 text-sm text-muted tabular-nums">
							<span>{task.target.label}: {phaseText(task)}{sending?.speed && `, ${sending.speed}`}</span>
							{#if sending?.direct}<DirectBadge />{/if}
						</div>
						{#if task.error}<p class="text-sm text-danger">{task.error}</p>{/if}
						<div class="-ml-2.5 flex flex-wrap">
							{#if task.phase === 'conflict'}
								<button type="button" class={small} onclick={() => (postponed = postponed.filter((id) => id !== task.id))}>
									Zdecyduj
								</button>
							{/if}
							{#if canPause(task)}
								<button type="button" class={small} onclick={() => manager.pause(task.id)}>Wstrzymaj</button>
							{/if}
							{#if canResume(task)}
								<button type="button" class={small} onclick={() => void transfers.resume(task.id)}>Wznów</button>
							{/if}
							{#if needsFile(task)}
								<label class={[small, 'flex items-center has-focus-visible:outline-2 has-focus-visible:outline-focus']}>
									Wybierz ten sam plik
									<input
										type="file"
										class="sr-only"
										aria-label="Wybierz ten sam plik: {task.name}"
										onchange={({ currentTarget }) => {
											const file = currentTarget.files?.[0];
											currentTarget.value = '';
											if (file) void transfers.resume(task.id, file);
										}}
									/>
								</label>
							{/if}
							{#if canCancel(task)}
								<button type="button" class={[small, 'text-danger']} aria-label="Anuluj: {task.name}" onclick={() => manager.cancel(task.id)}>
									Anuluj
								</button>
							{/if}
						</div>
					</div>
				</li>
			{/each}
		</ul>
	{:else}
		<p class="text-muted">Nic się teraz nie przesyła.</p>
	{/if}
	{#snippet footer()}
		{#if finished}<Button onclick={() => manager.clearFinished()}>Wyczyść zakończone</Button>{/if}
		<Button onclick={() => (transfers.open = false)}>Zamknij</Button>
	{/snippet}
</Dialog>

<Leaving value={conflict}>
	{#snippet children(conflict)}
		{#key conflict.id}
			<ConflictDialog
				task={conflict}
				upload={manager.conflictUpload(conflict)}
				choose={(choice) => void manager.resolveConflict(conflict.id, choice)}
				onclose={() => (postponed = [...postponed, conflict.id])}
			/>
		{/key}
	{/snippet}
</Leaving>
