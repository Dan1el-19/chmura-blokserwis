import { Code, ConnectError } from '@connectrpc/connect';
import { beforeEach, expect, it, vi } from 'vitest';
import { EntryKind, StorageLocation } from './gen/unisourcecfl/catalog/v1/catalog_pb.js';
import { UploadMode, UploadState } from './gen/unisourcecfl/upload/v1/upload_pb.js';
import type { MultipartController, MultipartProgressEvent } from './multipart/controller.js';
import { UploadManager } from './upload-manager.svelte.js';

const api = vi.hoisted(() => ({
	listEntries: vi.fn(),
	createUpload: vi.fn(),
	completeUpload: vi.fn(),
	getUpload: vi.fn(),
	cancelUpload: vi.fn(),
	uploadToTarget: vi.fn(),
	hash: vi.fn()
}));
vi.mock('./api.js', () => ({ catalog: api, uploads: api }));
vi.mock('./upload.js', async (original) => ({
	...(await original<typeof import('./upload.js')>()),
	calculateMd5Base64: api.hash,
	uploadToTarget: api.uploadToTarget
}));
beforeEach(() => {
	vi.resetAllMocks();
	api.hash.mockResolvedValue('md5');
	api.listEntries.mockResolvedValue({ entries: [], nextPageToken: '' });
	api.createUpload.mockImplementation(async () => ({
		session: {
			id: crypto.randomUUID(),
			state: UploadState.OPEN,
			storageLocation: StorageLocation.R2,
			attemptId: 'attempt-1'
		},
		target: { url: 'https://upload.example', headers: {} }
	}));
	api.completeUpload.mockResolvedValue({});
	api.cancelUpload.mockResolvedValue({});
	api.uploadToTarget.mockResolvedValue(undefined);
});

it('continues a queue across navigation and snapshots each batch destination and mode', async () => {
	const manager = new UploadManager(() => {});
	let finish!: () => void;
	api.uploadToTarget.mockImplementationOnce(
		() =>
			new Promise<void>((resolve) => {
				finish = resolve;
			})
	);
	manager.enqueue(
		[new File(['a'], 'one'), new File(['b'], 'two')],
		{ spaceId: 'private', parentId: 'folder', mode: UploadMode.AUTO, label: 'Personal / Folder' },
		100
	);
	await expect.poll(() => api.uploadToTarget.mock.calls.length).toBe(1);
	manager.enqueue(
		[new File(['c'], 'three')],
		{ spaceId: 'shared', mode: UploadMode.RUSTFS, label: 'Main' },
		100
	);
	expect(api.uploadToTarget.mock.calls[0][3].signal.aborted).toBe(false);
	finish();
	await expect.poll(() => manager.pendingCount).toBe(0);
	expect(
		api.createUpload.mock.calls.map((call) => [
			call[0].spaceId,
			call[0].parentId,
			call[0].uploadMode
		])
	).toEqual([
		['private', 'folder', UploadMode.AUTO],
		['private', 'folder', UploadMode.AUTO],
		['shared', undefined, UploadMode.RUSTFS]
	]);
	expect(manager.tasks.map((task) => task.phase)).toEqual(['done', 'done', 'done']);
});
it('cancels a queued task without losing later tasks and releases file references', async () => {
	const manager = new UploadManager(() => {});
	let finish!: () => void;
	api.uploadToTarget.mockImplementationOnce(
		() =>
			new Promise<void>((resolve) => {
				finish = resolve;
			})
	);
	manager.enqueue(
		[new File(['a'], 'one'), new File(['b'], 'two'), new File(['c'], 'three')],
		{ spaceId: 'private', mode: UploadMode.AUTO, label: 'Personal' },
		100
	);
	await expect.poll(() => api.uploadToTarget.mock.calls.length).toBe(1);
	manager.cancel(manager.tasks[1].id);
	finish();
	await expect.poll(() => manager.pendingCount).toBe(0);
	expect(api.createUpload.mock.calls.map((call) => call[0].name)).toEqual(['one', 'three']);
	expect(manager.tasks[1].phase).toBe('cancelled');
	expect(manager.tasks.every((task) => task.file === undefined)).toBe(true);
});
it('continues after a failed task and stops the whole queue on cancellation', async () => {
	const manager = new UploadManager(() => {});
	api.uploadToTarget.mockRejectedValueOnce(new Error('first failed')).mockImplementationOnce(
		(_file, _url, _headers, { signal }) =>
			new Promise((_resolve, reject) => {
				signal.addEventListener('abort', () => reject(new DOMException('cancelled', 'AbortError')));
			})
	);
	manager.enqueue(
		[new File(['a'], 'bad'), new File(['b'], 'active'), new File(['c'], 'queued')],
		{ spaceId: 'private', mode: UploadMode.R2, label: 'Personal' },
		100
	);
	await expect.poll(() => api.uploadToTarget).toHaveBeenCalledTimes(2);
	manager.cancelAll();
	await expect.poll(() => manager.pendingCount).toBe(0);
	expect(manager.tasks.map((task) => task.phase)).toEqual([
		'error',
		'cancelled',
		'cancelled'
	]);
	expect(api.createUpload).toHaveBeenCalledTimes(2);
});

it('removes only successful transfers five seconds after completion', async () => {
	const manager = new UploadManager(() => {});
	manager.enqueue(
		[new File([new Uint8Array(101)], 'invalid'), new File(['a'], 'done')],
		{ spaceId: 'private', mode: UploadMode.AUTO, label: 'Personal' },
		100
	);
	await expect.poll(() => manager.pendingCount).toBe(0);
	expect(manager.tasks[1].phase).toBe('done');
	await expect.poll(() => manager.tasks.length, { timeout: 6500 }).toBe(1);
	expect(manager.tasks[0].phase).toBe('error');
	manager.reset();
});

const target = { spaceId: 'private', parentId: 'folder', mode: UploadMode.AUTO, label: 'Umowy' };
const named = (name: string) => new File(['a'], name);
const phases = (manager: UploadManager) => Object.fromEntries(manager.tasks.map((task) => [task.name, task.phase]));

it('checks names once for a batch and holds the taken ones before reading the file', async () => {
	const manager = new UploadManager(() => {});
	const taken = { id: 'p1', name: 'Plan.pdf', kind: EntryKind.FILE, revision: 3 };
	const folder = { id: 'f1', name: 'Zdjęcia', kind: EntryKind.FOLDER, revision: 1 };
	api.listEntries
		.mockResolvedValueOnce({ entries: [taken], nextPageToken: 'dalej' })
		.mockResolvedValueOnce({ entries: [folder], nextPageToken: '' });
	await manager.addChecked([named('plan.pdf'), named('Zdjęcia'), named('a.txt'), named('A.txt')], target, 100);
	await expect.poll(() => phases(manager)['a.txt']).toBe('done');
	expect(phases(manager)).toEqual({ 'plan.pdf': 'conflict', Zdjęcia: 'conflict', 'a.txt': 'done', 'A.txt': 'conflict' });
	expect(manager.tasks.map((task) => task.conflictEntry?.id)).toEqual(['p1', 'f1', undefined, undefined]);
	expect(api.listEntries).toHaveBeenCalledTimes(2);
	expect(api.hash).toHaveBeenCalledTimes(1);

	api.listEntries.mockResolvedValue({ entries: [taken, folder], nextPageToken: '' });
	await manager.resolveConflict(manager.tasks[0].id, 'replace');
	await expect.poll(() => api.createUpload.mock.calls.length).toBe(2);
	expect(api.createUpload.mock.calls[1][0]).toMatchObject({ replaceEntryId: 'p1', replaceExpectedRevision: 3 });
	manager.reset();
});

it('sends nothing more after a reset', async () => {
	const manager = new UploadManager(() => {});
	const names = Promise.withResolvers<object>();
	api.listEntries.mockReturnValue(names.promise);
	const adding = manager.addChecked([named('a.txt')], target, 100);
	manager.reset();
	names.resolve({ entries: [], nextPageToken: '' });
	await adding;
	expect(manager.tasks).toEqual([]);

	let sent!: () => void;
	api.uploadToTarget.mockReturnValue(new Promise<void>((resolve) => (sent = resolve)));
	manager.enqueue([named('b.txt'), named('c.txt')], target, 100);
	await expect.poll(() => api.uploadToTarget.mock.calls.length).toBe(1);
	manager.reset();
	sent();
	await new Promise((resolve) => setTimeout(resolve, 20));
	expect(api.completeUpload).not.toHaveBeenCalled();
	expect(api.createUpload).toHaveBeenCalledTimes(1);
});

it('asks about a name taken while the file was being sent and keeps the original folder', async () => {
	const manager = new UploadManager(() => {});
	const refused = new ConnectError('ALREADY_EXISTS', Code.AlreadyExists);
	api.completeUpload.mockRejectedValueOnce(refused).mockRejectedValueOnce(refused);
	api.getUpload.mockResolvedValue({ session: { state: UploadState.OPEN, attemptId: 'attempt-1' } });
	api.cancelUpload.mockResolvedValue({ session: { state: UploadState.CANCELLED } });
	await manager.addChecked([named('plan.pdf')], target, 100);
	const taken = { id: 'p1', name: 'plan.pdf', kind: EntryKind.FILE, revision: 3 };
	api.listEntries.mockResolvedValue({ entries: [taken], nextPageToken: '' });
	await expect.poll(() => phases(manager)['plan.pdf']).toBe('conflict');

	await manager.resolveConflict(manager.tasks[0].id, 'keep');
	await expect.poll(() => api.completeUpload.mock.calls.length).toBe(3);
	const [first, second] = api.createUpload.mock.calls.map(([request]) => request);
	expect(second).toMatchObject({ spaceId: first.spaceId, parentId: first.parentId });
	expect(second.name).not.toBe('plan.pdf');
	manager.reset();
});

it('counts only sent bytes of a large file towards the speed, also when a part starts again', () => {
	let report!: (event: MultipartProgressEvent) => void;
	const manager = new UploadManager(() => {}, {
		subscribeProgress: (listener: typeof report) => ((report = listener), () => {})
	} as unknown as MultipartController);
	manager.tasks.push({ id: 'a', multipartLocalId: 'a', name: 'film', sizeBytes: 300, target: { spaceId: 's', mode: UploadMode.RUSTFS, label: 'S' }, phase: 'uploading', progress: 0 });
	const add = vi.spyOn(manager.speed, 'add').mockImplementation(() => {});
	// The server already has the first part.
	report({ localId: 'a', partNumber: 1, loaded: 100, total: 100 });
	report({ localId: 'a', partNumber: 2, loaded: 40, total: 100, atHome: true });
	report({ localId: 'a', partNumber: 2, loaded: 90, total: 100, atHome: true });
	report({ localId: 'a', partNumber: 2, loaded: 30, total: 100, atHome: false });
	report({ localId: 'a', partNumber: 2, loaded: 100, total: 100 });
	expect(add.mock.calls).toEqual([[40, true], [50, true], [30, false]]);
	expect(manager.tasks[0].progress).toBe(66);
});

/** An unfinished upload as it comes back after a reload, and a fresh choice of a file with the same name. */
async function withInterrupted(sizeBytes: number) {
	const multipart = {
		subscribeProgress: () => () => {},
		start: vi.fn().mockResolvedValue({ phase: 'completed' }),
		cancel: vi.fn().mockResolvedValue(undefined),
		pause: vi.fn()
	};
	const manager = new UploadManager(() => {}, multipart as unknown as MultipartController);
	manager.tasks.push({ id: 'stary', multipartLocalId: 'stary', name: 'Film.mp4', sizeBytes, target, phase: 'needsFile', progress: 0 });
	await manager.addChecked([named('film.mp4')], target, 100);
	expect(manager.tasks.map((task) => task.phase)).toEqual(['needsFile', 'conflict']);
	return { manager, multipart, task: manager.tasks[1] };
}

it('continues an interrupted upload when the same file is chosen again', async () => {
	const { manager, multipart, task } = await withInterrupted(1);
	const { file } = task;
	expect(manager.conflictUpload(task)).toEqual({ interrupted: true, resumable: true });
	await manager.resolveConflict(task.id, 'resume');
	await expect.poll(() => manager.tasks.map(({ id, phase }) => [id, phase])).toEqual([['stary', 'done']]);
	expect(multipart.start).toHaveBeenCalledWith(file, expect.anything(), UploadMode.AUTO, 'stary');
	expect(api.createUpload).not.toHaveBeenCalled();
	manager.reset();
});

it('sends a file anew under its own name in place of an interrupted upload', async () => {
	const { manager, multipart, task } = await withInterrupted(2);
	expect(manager.conflictUpload(task)).toEqual({ interrupted: true, resumable: false });
	await manager.resolveConflict(task.id, 'replace');
	await expect.poll(() => manager.tasks.map(({ phase }) => phase)).toEqual(['cancelled', 'done']);
	expect(multipart.cancel).toHaveBeenCalledWith('stary');
	expect(api.createUpload.mock.calls[0][0].name).toBe('film.mp4');
	expect(api.createUpload.mock.calls[0][0].replaceEntryId).toBeUndefined();
	manager.reset();
});

it('replaces the file in the folder also when an interrupted upload has the same name', async () => {
	api.listEntries.mockResolvedValue({ entries: [{ id: 'p1', name: 'Film.mp4', kind: EntryKind.FILE, revision: 3 }], nextPageToken: '' });
	const { manager, multipart, task } = await withInterrupted(1);
	expect(task.conflictEntry?.id).toBe('p1');
	expect(manager.conflictUpload(task)).toBeUndefined();
	await manager.resolveConflict(task.id, 'replace');
	await expect.poll(() => api.createUpload.mock.calls.length).toBe(1);
	expect(api.createUpload.mock.calls[0][0]).toMatchObject({ replaceEntryId: 'p1', replaceExpectedRevision: 3 });
	expect(multipart.cancel).toHaveBeenCalledWith('stary');
	manager.reset();
});

it('does not cancel an upload that the server is already saving', async () => {
	const { manager, multipart, task } = await withInterrupted(1);
	manager.tasks[0].phase = 'verifying';
	await manager.resolveConflict(task.id, 'replace');
	expect(task).toMatchObject({ phase: 'conflict', error: expect.stringContaining('Spróbuj za chwilę') });
	expect(multipart.cancel).not.toHaveBeenCalled();
	manager.reset();
});
