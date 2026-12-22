import type { UploadTask } from '#lib/upload-manager.svelte.js';
import type { Transfers } from '../data/transfers.svelte.js';

const PHASES: Record<UploadTask['phase'], string> = {
	queued: 'Czeka',
	needsFile: 'Przerwane, wybierz ten sam plik',
	conflict: 'Potrzebna decyzja',
	paused: 'Wstrzymane',
	checksum: 'Czytam plik',
	preparing: 'Przygotowuję',
	uploading: 'Przesyłam',
	retrying: 'Ponawiam',
	finalizing: 'Kończę',
	verifying: 'Sprawdzam plik na serwerze',
	done: 'Przesłano',
	cancelled: 'Anulowano',
	error: 'Nie przesłano'
};

export function phaseText(task: UploadTask): string {
	const text = PHASES[task.phase];
	return task.phase === 'uploading' || task.phase === 'retrying' ? `${text}, ${task.progress}%` : text;
}

/** What the card says; nothing when there is nothing left to watch or decide. */
export function cardText({ manager, running }: Transfers): string {
	const count = (phase: UploadTask['phase']) => manager.tasks.filter((task) => task.phase === phase).length;
	if (count('conflict')) return 'Potrzebna decyzja';
	if (running.length) return 'Przesyłanie';
	if (count('needsFile')) return 'Przerwane przesyłanie';
	if (count('paused')) return 'Wstrzymane';
	const failed = count('error');
	return failed ? `Nie przesłano: ${failed}` : '';
}
