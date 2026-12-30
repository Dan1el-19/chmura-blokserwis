import type { UploadTask } from '#lib/upload-manager.svelte.js';
import { formatSize } from '../files/format.js';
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
	return isSending(task) || (task.phase === 'preparing' && task.progress) ? `${text}, ${task.progress}%` : text;
}

const isSending = (task: UploadTask) => task.phase === 'uploading' || task.phase === 'retrying';

/** How fast this file goes and which way, once known. */
export function sendingOf({ manager: { speed } }: Transfers, task: UploadTask): { speed: string; direct: boolean } | undefined {
	if (!isSending(task)) return undefined;
	return { speed: speedText(speed.bytesPerSecond), direct: speed.atHome };
}

/** The line under the progress of all files: the speed or, when nothing is being sent, what is being done. */
export function cardDetails({ manager: { speed }, running }: Transfers): { text: string; direct: boolean } {
	const current = running.find((task) => task.phase !== 'queued') ?? running[0];
	return { text: speedText(speed.bytesPerSecond) || (current ? phaseText(current) : ''), direct: speed.atHome };
}

function speedText(bytesPerSecond: number | undefined): string {
	return bytesPerSecond === undefined ? '' : `${formatSize(Math.round(bytesPerSecond))}/s`;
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
