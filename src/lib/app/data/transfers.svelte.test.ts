import { Code, ConnectError } from '@connectrpc/connect';
import { beforeEach, expect, it, vi } from 'vitest';
import { UploadMode, UploadState } from '#lib/gen/unisourcecfl/upload/v1/upload_pb.js';
import { Toasts } from '../ui/toast.svelte.js';
import { createAppQueryClient } from './client.js';
import { Transfers } from './transfers.svelte.js';

const api = vi.hoisted(() => ({
	getUploadLimits: vi.fn(),
	getDirectUploadStatus: vi.fn(),
	listEntries: vi.fn(),
	createUpload: vi.fn(),
	completeUpload: vi.fn(),
	cancelUpload: vi.fn(),
	uploadToTarget: vi.fn()
}));
vi.mock('#lib/api.js', () => ({ catalog: api, uploads: api, storageSettings: api, multipartUploads: {} }));
vi.mock('#lib/upload.js', async (original) => ({
	...(await original<typeof import('#lib/upload.js')>()),
	calculateMd5Base64: async () => 'md5',
	uploadToTarget: api.uploadToTarget
}));

const account = { userId: 'alice', sessionId: 's1' };
const target = { spaceId: 'main', folderId: 'f1', label: 'Umowy' };
const file = (name: string, size = 1) => new File([new Uint8Array(size)], name);
let toasts: Toasts;
let transfers: Transfers;

beforeEach(() => {
	vi.resetAllMocks();
	localStorage.clear();
	api.getUploadLimits.mockResolvedValue({ maxUploadBytes: 100n });
	api.getDirectUploadStatus.mockResolvedValue({ available: true });
	api.listEntries.mockResolvedValue({ entries: [], nextPageToken: '' });
	api.createUpload.mockResolvedValue({
		session: { id: 'u1', state: UploadState.OPEN, attemptId: 'a1' },
		target: { url: 'https://upload.example', headers: {} }
	});
	api.completeUpload.mockResolvedValue({});
	api.cancelUpload.mockResolvedValue({});
	toasts = new Toasts();
	transfers = new Transfers(createAppQueryClient(), account, toasts);
});

it('liczy postęp według rozmiaru i mówi, ile przesłano', async () => {
	const sending: { progress: (loaded: number, total: number) => void; end: () => void }[] = [];
	api.uploadToTarget.mockImplementation(
		(_file, _url, _headers, { onProgress }) => new Promise<void>((end) => sending.push({ progress: onProgress, end }))
	);
	api.getUploadLimits.mockResolvedValue({ maxUploadBytes: 100n, canManage: true });
	localStorage.setItem('unisource-cloud:alice:upload-mode', String(UploadMode.RUSTFS));
	expect(transfers.unsafeToClose).toBe(false);
	await transfers.add([file('a', 75), file('b', 25)], target);
	await vi.waitFor(() => expect(sending).toHaveLength(1));
	expect(api.createUpload.mock.calls[0][0]).toMatchObject({ spaceId: 'main', parentId: 'f1', uploadMode: UploadMode.RUSTFS });
	expect(transfers.unsafeToClose).toBe(true);
	// Files already added keep the place chosen before.
	localStorage.setItem('unisource-cloud:alice:upload-mode', String(UploadMode.R2));
	sending[0].progress(1, 3);
	expect(transfers.progress).toBe(24);
	sending[0].end();
	await vi.waitFor(() => expect(sending).toHaveLength(2));
	expect(api.createUpload.mock.calls[1][0].uploadMode).toBe(UploadMode.RUSTFS);
	expect(transfers.progress).toBe(75);
	sending[1].end();
	await vi.waitFor(() => expect(toasts.current?.text).toBe('Przesłano: 2'));
	expect(transfers.unsafeToClose).toBe(false);
	transfers.dispose();
});

it('pliki zwykłego konta idą tam, gdzie wskaże serwer, mimo dawnego wyboru', async () => {
	localStorage.setItem('unisource-cloud:alice:upload-mode', String(UploadMode.RUSTFS));
	await transfers.add([file('a')], target);
	await vi.waitFor(() => expect(api.createUpload).toHaveBeenCalled());
	expect(api.createUpload.mock.calls[0][0].uploadMode).toBe(UploadMode.AUTO);
	transfers.dispose();
});

it('Direct przy wyłączonym serwerze niczego nie zaczyna i nie zmienia trybu sam', async () => {
	api.getUploadLimits.mockResolvedValue({ maxUploadBytes: 100n, canManage: true });
	api.getDirectUploadStatus.mockResolvedValue({ available: false });
	localStorage.setItem('unisource-cloud:alice:upload-mode', String(UploadMode.RUSTFS));
	await transfers.add([file('a')], target);
	expect(toasts.current?.text).toMatch('Serwer jest nieosiągalny');
	expect(transfers.manager.tasks).toEqual([]);
	// The state is asked again, not remembered.
	api.getDirectUploadStatus.mockResolvedValue({ available: true });
	await transfers.add([file('a')], target);
	await vi.waitFor(() => expect(api.createUpload).toHaveBeenCalled());
	expect(api.createUpload.mock.calls[0][0].uploadMode).toBe(UploadMode.RUSTFS);
	transfers.dispose();
});

it('nieudane sprawdzenie serwera nie blokuje Direct, a Auto o serwer nie pyta', async () => {
	api.getUploadLimits.mockResolvedValue({ maxUploadBytes: 100n, canManage: true });
	api.getDirectUploadStatus.mockRejectedValue(new ConnectError('', Code.Unimplemented));
	await transfers.add([file('a')], target);
	expect(api.getDirectUploadStatus).not.toHaveBeenCalled();
	localStorage.setItem('unisource-cloud:alice:upload-mode', String(UploadMode.RUSTFS));
	await transfers.add([file('b')], target);
	await vi.waitFor(() => expect(api.createUpload).toHaveBeenCalledTimes(2));
	expect(api.createUpload.mock.calls[1][0].uploadMode).toBe(UploadMode.RUSTFS);
	transfers.dispose();
});

it('nieprawidłowy limit z serwera zatrzymuje wysyłanie', async () => {
	api.getUploadLimits.mockResolvedValue({ maxUploadBytes: 100_000_001n });
	await transfers.add([file('a')], target);
	expect(toasts.current?.text).toBe('Nie udało się sprawdzić limitu przesyłania.');
	expect(transfers.manager.tasks).toEqual([]);
});

it('za duży plik dostaje komunikat, a pozostałe idą', async () => {
	await transfers.add([file('duży', 101), file('mały')], target);
	await vi.waitFor(() => expect(toasts.current?.text).toBe('Przesłano: 1'));
	expect(transfers.manager.tasks[0]).toMatchObject({ phase: 'error', error: 'Pojedynczy plik może mieć maksymalnie 100 B.' });
	transfers.dispose();
});

it('po wylogowaniu niczego nie kończy', async () => {
	let end!: () => void;
	api.uploadToTarget.mockReturnValue(new Promise<void>((resolve) => (end = resolve)));
	await transfers.add([file('a')], target);
	await vi.waitFor(() => expect(api.uploadToTarget).toHaveBeenCalled());
	transfers.dispose();
	end();
	await new Promise((resolve) => setTimeout(resolve, 20));
	expect(api.completeUpload).not.toHaveBeenCalled();
	expect(transfers.manager.tasks).toEqual([]);
	expect(toasts.current).toBeNull();
});
