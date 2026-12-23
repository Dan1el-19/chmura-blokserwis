import type { GetQuotePdfResponse, QuoteRevisionInfo } from '#lib/gen/unisource/v2/quotes_pb.js';
import { getQuoteClient } from '#lib/api.js';
import type { QuoteDraftSession } from './draft-session.svelte.js';
import { readPdfResponse, samePdfIdentity, type PdfIdentity } from './pdf-preview.js';
import { isMissing, optional, quoteError } from './ui.js';

const PREPARE_AFTER_MS = 400;
const REVISIONS = 20;

function wait(ms: number, signal: AbortSignal): Promise<void> {
	return new Promise((resolve, reject) => {
		const timer = setTimeout(() => {
			signal.removeEventListener('abort', aborted);
			resolve();
		}, ms);
		function aborted() {
			clearTimeout(timer);
			reject(new DOMException('Przerwano', 'AbortError'));
		}
		signal.addEventListener('abort', aborted, { once: true });
	});
}

function knownTemplate(version: string, expected?: string): boolean {
	return expected ? version === expected : version === '4' || version === '5';
}

const get = async (url: string, signal: AbortSignal) =>
	readPdfResponse(await fetch(url, { signal, credentials: 'omit', cache: 'no-store' }));

/** What the client will get: the PDF of the draft, of a proposal and of every approved revision. */
export class QuoteDocument {
	bytes = $state.raw<Uint8Array>();
	/** Quotes older than the PDF preview come as a page instead. */
	html = $state('');
	error = $state('');
	loading = $state(false);
	revisions = $state.raw<QuoteRevisionInfo[]>([]);
	revisionPdfs = $state.raw<Record<string, GetQuotePdfResponse | undefined>>({});
	published = $state.raw<GetQuotePdfResponse>();
	proposal = $state.raw<{ operationId: string; templateVersion: string; bytes: Uint8Array }>();
	proposalError = $state.raw<{ operationId: string; message: string; failed: boolean }>();

	#session: QuoteDraftSession;
	#identity = $state.raw<PdfIdentity>();
	#shown = $state.raw<Uint8Array>();
	#revision = $state(0n);
	#offset = $state(0);
	#request = 0;
	#abort: AbortController | undefined;
	#proposalAbort: AbortController | undefined;
	#preparing = '';
	#timer: ReturnType<typeof setTimeout> | undefined;
	#disposed = false;

	constructor(session: QuoteDraftSession) {
		this.#session = session;
	}

	/** The person sees the PDF of exactly this version of the draft. */
	readonly current = $derived.by(() => {
		const { id, quote, saveState } = this.#session;
		return Boolean(
			this.bytes &&
				this.#shown === this.bytes &&
				this.#identity?.quoteId === id &&
				this.#identity.revision === 0n &&
				this.#identity.draftVersion === quote?.draftVersion &&
				saveState === 'clean' &&
				!this.loading &&
				!this.error
		);
	});
	/** The PDF with the number can be downloaded. */
	readonly ready = $derived.by(() =>
		Boolean(
			this.published?.status === 'succeeded' &&
				this.published.url &&
				this.published.revision === this.#session.quote?.currentRevision
		)
	);
	readonly statuses = $derived([this.published?.status, ...Object.values(this.revisionPdfs).map((pdf) => pdf?.status)]);
	readonly newer = $derived(this.#offset > 0);
	readonly older = $derived(this.revisions.length === REVISIONS);

	dispose(): void {
		this.#disposed = true;
		this.#abort?.abort();
		this.#proposalAbort?.abort();
		clearTimeout(this.#timer);
	}

	/** Prepares the PDF of the saved draft in the background. */
	schedule(): void {
		clearTimeout(this.#timer);
		const { draft, old, quote } = this.#session;
		if (this.#revision !== 0n || !draft || quote?.archived) return;
		if (old || !draft.title.trim() || !draft.client.trim() || !draft.documentDate || !draft.lines.length) return;
		this.#timer = setTimeout(() => {
			if (!this.#session.dirty && this.#session.saveState !== 'saving') void this.#load(0n);
		}, PREPARE_AFTER_MS);
	}

	async show(revision = 0n): Promise<void> {
		if (!(await this.#session.flush())) return;
		await this.#load(revision);
	}

	/** Called once the PDF is really on the screen. */
	shown(bytes: Uint8Array): void {
		if (this.bytes === bytes) this.#shown = bytes;
	}

	failedToShow(bytes: Uint8Array): void {
		if (this.bytes === bytes) this.#shown = undefined;
	}

	async retry(): Promise<void> {
		const { id, quote, old } = this.#session;
		if (!quote) return;
		if (old) return this.#load(this.#revision);
		const revision = this.#revision;
		const draftVersion = revision ? 0n : quote.draftVersion;
		const scope = `retry-preview:${revision}:${draftVersion}`;
		try {
			await getQuoteClient().retryQuotePdf({
				quoteId: id,
				revision,
				draftVersion,
				idempotencyKey: this.#session.key(scope)
			});
			this.#session.forget(scope);
			await this.#load(revision);
		} catch (reason) {
			this.error = quoteError(reason);
		}
	}

	retryRevision(revision: bigint): Promise<void> {
		return this.#session.run(
			`retry:${revision}`,
			async (idempotencyKey) => {
				await getQuoteClient().retryQuotePdf({ quoteId: this.#session.id, revision, idempotencyKey });
			},
			false
		);
	}

	/** Without a revision downloads the PDF of the draft. Tells whether the download started. */
	async download(revision = 0n): Promise<boolean> {
		const { id, quote } = this.#session;
		try {
			const draftVersion = revision ? 0n : (quote?.draftVersion ?? 0n);
			const result = await getQuoteClient().getQuotePdf({ quoteId: id, revision, draftVersion });
			if (result.url) {
				// The server answers with an attachment, so the page stays where it is.
				const link = document.createElement('a');
				link.href = result.url;
				link.rel = 'noopener';
				link.click();
				return true;
			}
			this.#session.error =
				result.status === 'failed'
					? 'Nie udało się przygotować PDF. Możesz spróbować ponownie.'
					: 'Ten PDF nie jest jeszcze gotowy. Spróbuj ponownie za chwilę.';
		} catch (reason) {
			this.#session.error = quoteError(reason);
		}
		return false;
	}

	async loadRevisions(offset = this.#offset): Promise<void> {
		const { id, quote } = this.#session;
		if (!quote?.currentRevision) return;
		const { revisions } = await getQuoteClient().listQuoteRevisions({
			quoteId: id,
			pageOffset: offset,
			pageSize: REVISIONS
		});
		if (this.#disposed) return;
		this.revisions = revisions;
		this.#offset = offset;
	}

	async turn(pages: 1 | -1): Promise<void> {
		try {
			await this.loadRevisions(this.#offset + pages * REVISIONS);
			this.#session.refreshQuietly();
		} catch (reason) {
			this.#session.error = quoteError(reason);
		}
	}

	/** Reads again how far the PDFs of approved revisions are. */
	async refresh(): Promise<void> {
		const { id, quote } = this.#session;
		if (!quote?.currentRevision) return;
		const api = getQuoteClient();
		const waiting = this.revisions.filter(({ revision }) => this.revisionPdfs[String(revision)]?.status !== 'succeeded');
		const [newest, ...pdfs] = await Promise.allSettled(
			[quote.currentRevision, ...waiting.map(({ revision }) => revision)].map((revision) =>
				optional(api.getQuotePdf({ quoteId: id, revision }))
			)
		);
		if (this.#disposed) return;
		if (newest.status === 'fulfilled') this.published = newest.value;
		const next = { ...this.revisionPdfs };
		waiting.forEach(({ revision }, index) => {
			const result = pdfs[index];
			if (result.status === 'fulfilled') next[String(revision)] = result.value;
		});
		this.revisionPdfs = next;
		const failed = [newest, ...pdfs].find((result) => result.status === 'rejected');
		if (failed) throw failed.reason;
	}

	async #load(revision: bigint): Promise<void> {
		if (this.#session.old) return this.#loadPage(revision);
		const { id, quote, draft } = this.#session;
		if (!quote || !draft) return;
		clearTimeout(this.#timer);
		this.#abort?.abort();
		const controller = new AbortController();
		this.#abort = controller;
		const request = ++this.#request;
		const expected = revision
			? this.revisions.find((entry) => entry.revision === revision)?.templateVersion
			: undefined;
		const identity: PdfIdentity = {
			quoteId: id,
			revision,
			draftVersion: revision ? 0n : quote.draftVersion,
			templateVersion: expected ?? this.#identity?.templateVersion ?? ''
		};
		this.#revision = revision;
		this.error = '';
		if (this.#identity && this.bytes && samePdfIdentity(this.#identity, identity)) {
			this.loading = false;
			return;
		}
		this.bytes = this.#shown = this.#identity = undefined;
		if (!revision && !draft.lines.length) {
			this.error = 'Dodaj pozycję, aby przygotować podgląd PDF.';
			this.loading = false;
			return;
		}
		this.loading = true;
		const current = () =>
			!this.#disposed &&
			!controller.signal.aborted &&
			request === this.#request &&
			(revision !== 0n ||
				(!this.#session.dirty && this.#session.quote?.draftVersion === identity.draftVersion));
		const show = (bytes: Uint8Array) => {
			this.bytes = bytes;
			this.#identity = identity;
			this.#session.refreshQuietly();
		};
		try {
			const api = getQuoteClient();
			const read = () => api.getQuotePdf({ quoteId: id, revision, draftVersion: identity.draftVersion });
			let generated = false;
			while (current()) {
				let result: GetQuotePdfResponse;
				try {
					result = await read();
				} catch (reason) {
					if (revision || !isMissing(reason) || generated) throw reason;
					if (quote.archived) throw new Error('Ten szkic nie ma PDF. Przywróć wycenę, aby go przygotować.', { cause: reason });
					await api.generateDraftPdf({
						quoteId: id,
						expectedVersion: identity.draftVersion,
						idempotencyKey: this.#session.key(`preview-pdf:${identity.draftVersion}`)
					});
					generated = true;
					await wait(1500, controller.signal);
					continue;
				}
				if (!current()) return;
				if (
					result.revision !== identity.revision ||
					result.draftVersion !== identity.draftVersion ||
					!knownTemplate(result.templateVersion, expected)
				)
					throw new Error('Otrzymano PDF innej wersji wyceny.');
				if (result.status === 'failed') throw new Error('Nie udało się przygotować PDF.');
				identity.templateVersion = result.templateVersion;
				if (result.status !== 'succeeded' || !result.url) {
					await wait(1500, controller.signal);
					continue;
				}
				const ready = this.proposal;
				if (
					!revision &&
					ready &&
					result.proposalOperationId === ready.operationId &&
					result.templateVersion === ready.templateVersion
				)
					return show(ready.bytes);
				let bytes: Uint8Array;
				try {
					bytes = await get(result.url, controller.signal);
				} catch (reason) {
					// The address works for a short time only, so ask for a new one once.
					if (!current()) return;
					const again = await read();
					if (!current()) return;
					if (
						again.revision !== identity.revision ||
						again.draftVersion !== identity.draftVersion ||
						again.templateVersion !== identity.templateVersion ||
						!again.url
					)
						throw reason;
					bytes = await get(again.url, controller.signal);
				}
				if (current()) show(bytes);
				return;
			}
		} catch (reason) {
			if (current()) this.error = quoteError(reason);
		} finally {
			if (request === this.#request) this.loading = false;
		}
	}

	async #loadPage(revision: bigint): Promise<void> {
		if (revision !== this.#revision) this.html = '';
		this.#revision = revision;
		const request = ++this.#request;
		this.error = '';
		this.loading = true;
		const current = () => !this.#disposed && request === this.#request;
		try {
			const { html } = await getQuoteClient().getQuotePreview({ quoteId: this.#session.id, revision });
			if (current()) this.html = html;
		} catch (reason) {
			if (current()) this.error = quoteError(reason);
		} finally {
			if (current()) this.loading = false;
		}
	}

	/**
	 * Prepares the PDF of a proposal ahead of time. It never changes the saved draft and
	 * never passes for its document.
	 */
	async prepareProposal(operationId: string, draftVersion: bigint, again = false): Promise<void> {
		const wanted = `${operationId}:${draftVersion}`;
		if (this.#preparing === wanted && !again) return;
		this.#preparing = wanted;
		this.#proposalAbort?.abort();
		const controller = new AbortController();
		this.#proposalAbort = controller;
		const { signal } = controller;
		const retryFailed = again && this.proposalError?.failed;
		this.proposalError = undefined;
		const current = () => !this.#disposed && !signal.aborted;
		const { id } = this.#session;
		let failed = false;
		try {
			const api = getQuoteClient();
			if (retryFailed) {
				const scope = `retry-proposal-pdf:${operationId}`;
				await api.retryQuotePdf({
					quoteId: id,
					proposalOperationId: operationId,
					idempotencyKey: this.#session.key(scope)
				});
				this.#session.forget(scope);
			}
			let generated = false;
			while (current()) {
				let result: GetQuotePdfResponse;
				try {
					result = await api.getQuotePdf({ quoteId: id, proposalOperationId: operationId }, { signal });
				} catch (reason) {
					if (!isMissing(reason) || generated || !current()) throw reason;
					await api.generateDraftPdf({
						quoteId: id,
						expectedVersion: draftVersion,
						proposalOperationId: operationId,
						idempotencyKey: this.#session.key(`proposal-pdf:${operationId}`)
					});
					generated = true;
					await wait(1000, signal);
					continue;
				}
				if (!current()) return;
				if (
					result.proposalOperationId !== operationId ||
					result.draftVersion !== draftVersion ||
					result.revision !== 0n ||
					!knownTemplate(result.templateVersion)
				)
					throw new Error('Otrzymano PDF innej propozycji.');
				if (result.status === 'failed') {
					failed = true;
					throw new Error('Nie udało się przygotować PDF propozycji.');
				}
				if (result.status !== 'succeeded' || !result.url) {
					await wait(1000, signal);
					continue;
				}
				const bytes = await get(result.url, signal);
				if (current()) this.proposal = { operationId, templateVersion: result.templateVersion, bytes };
				return;
			}
		} catch (reason) {
			if (current()) this.proposalError = { operationId, message: quoteError(reason), failed };
		}
	}
}
