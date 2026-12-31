import type { QueryClient } from '@tanstack/svelte-query';
import { createContext } from 'svelte';
import { multipartUploads } from '#lib/api.js';
import { MultipartController, type MultipartControllerOptions } from '#lib/multipart/controller.js';
import { IndexedDbMultipartSessionStore } from '#lib/multipart/session-store.js';
import { UploadMode } from '#lib/gen/unisourcecfl/upload/v1/upload_pb.js';
import { storageErrorMessage } from '#lib/storage-error.js';
import { MAX_UPLOAD_BYTES } from '#lib/upload.js';
import { UploadManager, type UploadTask } from '#lib/upload-manager.svelte.js';
import type { Account } from '../auth/session.svelte.js';
import type { Toasts } from '../ui/toast.svelte.js';
import type { Target } from './changes.svelte.js';
import { keys } from './keys.js';
import { homeNetwork } from '#lib/home-network.js';
import { directUploadOptions, limitsOptions } from './settings.js';
import { readUploadMode } from './upload-mode.js';

/** Phases that end by themselves, without the person. */
const RUNNING = new Set<UploadTask['phase']>(['queued', 'checksum', 'preparing', 'uploading', 'retrying', 'finalizing', 'verifying']);

/** Files being sent for one signed-in person. */
export class Transfers {
	readonly manager: UploadManager;
	/** Whether the window with the list of files is open. */
	open = $state(false);
	#client: QueryClient;
	#account: Account;
	#toasts: Toasts;
	#multipart: MultipartController;
	/** What the current run has sent already, because finished files leave the list. */
	#sentBytes = $state(0);
	#sentFiles = 0;
	readonly running = $derived.by(() => this.manager.tasks.filter((task) => RUNNING.has(task.phase)));
	readonly progress = $derived.by(() => {
		let sent = this.#sentBytes;
		let all = this.#sentBytes;
		for (const task of this.running) {
			all += task.sizeBytes;
			// Before sending, `progress` tells how much of the file has been read.
			if (task.phase !== 'checksum' && task.phase !== 'preparing') sent += (task.sizeBytes * task.progress) / 100;
		}
		return all ? Math.floor((sent / all) * 100) : 0;
	});
	/** Whether new files would now go straight to the server in the home network. Only an administrator can choose that way. */
	directReady(canManage: boolean | undefined): boolean {
		return !!canManage && readUploadMode(this.#account.userId) === UploadMode.RUSTFS && homeNetwork.ready;
	}

	/** Looks for the home network again. Not while sending: a busy connection answers late, and the files would leave the short way. */
	lookForHome(): void {
		if (!this.running.length && readUploadMode(this.#account.userId) === UploadMode.RUSTFS) void homeNetwork.check();
	}

	/** The server checks a sent file on its own, so that part survives closing the page. */
	readonly unsafeToClose = $derived(this.running.some((task) => task.phase !== 'verifying'));

	constructor(
		client: QueryClient,
		account: Account,
		toasts: Toasts,
		options: { multipart?: Partial<MultipartControllerOptions> } = {}
	) {
		this.#client = client;
		this.#account = account;
		this.#toasts = toasts;
		this.#multipart = new MultipartController({
			ownerId: account.userId,
			rpc: multipartUploads,
			store: new IndexedDbMultipartSessionStore(),
			atHome: () => homeNetwork.ready,
			...options.multipart
		});
		this.manager = new UploadManager((task) => this.#sent(task), this.#multipart);
		this.manager.setAccountId(account.userId);
	}

	async add(files: File[], target: Target): Promise<void> {
		if (!files.length) return;
		if (!this.running.length) this.#sentBytes = this.#sentFiles = 0;
		try {
			const { maxUploadBytes, canManage } = await this.#loadLimits();
			// Only an administrator sees the choice, so one saved earlier by someone else must not stay in force.
			const mode = canManage ? readUploadMode(this.#account.userId) : UploadMode.AUTO;
			const direct = mode === UploadMode.RUSTFS ? await this.#directStatus() : undefined;
			if (direct?.available === false) {
				this.#toasts.show('Serwer jest nieosiągalny, więc Direct nie działa. Zmień miejsce zapisu na Auto lub R2 albo spróbuj później.');
				return;
			}
			if (mode === UploadMode.RUSTFS) await homeNetwork.enter(direct?.homeNetwork);
			await this.manager.addChecked(
				files,
				{ spaceId: target.spaceId, parentId: target.folderId || undefined, label: target.label, mode },
				Number(maxUploadBytes)
			);
		} catch (error) {
			this.#toasts.show(storageErrorMessage(error));
		}
	}

	/** Continues a large file; after a reload the person has to choose it again. */
	async resume(id: string, file?: File): Promise<void> {
		try {
			await Promise.all([this.#loadLimits(), homeNetwork.check()]);
			this.manager.resume(id, file);
		} catch (error) {
			this.#toasts.show(storageErrorMessage(error));
		}
	}

	dispose(): void {
		this.manager.reset();
		this.#multipart.setAccountId('signed-out');
	}

	/** Nothing when the state is not known; then starting the upload tells. */
	async #directStatus() {
		return this.#client.fetchQuery(directUploadOptions(this.#account)).catch(() => undefined);
	}

	async #loadLimits() {
		const limits = await this.#client.fetchQuery(limitsOptions(this.#account));
		if (limits.maxUploadBytes > BigInt(MAX_UPLOAD_BYTES)) throw new Error('Nie udało się sprawdzić limitu przesyłania.');
		this.manager.setMultipartCapabilities(limits.multipart);
		return limits;
	}

	#sent(task: UploadTask): void {
		this.#sentBytes += task.sizeBytes;
		this.#sentFiles++;
		void this.#client.invalidateQueries({ queryKey: keys.lists(this.#account) });
		// The next file starts after this call, so the end of a run shows only a moment later.
		setTimeout(() => this.#finishRun());
	}

	#finishRun(): void {
		if (this.running.length || !this.#sentFiles) return;
		this.#toasts.show(`Przesłano: ${this.#sentFiles}`);
		this.#sentFiles = 0;
		this.#sentBytes = 0;
	}
}

export const [getTransfers, setTransfers] = createContext<Transfers>();
