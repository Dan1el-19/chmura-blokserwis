import { create } from '@bufbuild/protobuf';
import { Code, ConnectError } from '@connectrpc/connect';
import { getQuoteClient } from '#lib/api.js';
import {
	QuoteDraftSchema,
	QuoteImportMappingSchema,
	QuoteLineSchema,
	QuotePriceMode,
	type Quote,
	type QuoteDraft,
	type QuoteImportResult,
	type QuoteLine,
	type QuoteWorkflowState
} from '#lib/gen/unisource/v2/quotes_pb.js';
import { QuoteAssistant } from './assistant.svelte.js';
import { QuoteDocument } from './document.svelte.js';
import { sheetProblem } from './new-quote.svelte.js';
import { complete, draftText, optional, quoteError, shouldPollQuote } from './ui.js';
import { isStage, persistedStage, wizardStep, type WizardLocation, type WizardStage } from './wizard-state.js';

const SAVE_AFTER_MS = 800;
const SAVE_AGAIN_AFTER_MS = 250;
const REFRESH_MS = 2500;

const aborted = (reason: unknown) => reason instanceof ConnectError && reason.code === Code.Aborted;

/**
 * One open quote. It lives as long as the quote is open, so moving between steps loses
 * neither unsaved changes nor the work of the assistant.
 */
export class QuoteDraftSession {
	quote = $state.raw<Quote>();
	draft = $state<QuoteDraft>();
	/** The first read of the quote ended, well or badly. */
	loaded = $state(false);
	/** Why the quote could not be opened. */
	failure = $state.raw<unknown>();
	busy = $state(false);
	moving = $state(false);
	error = $state('');
	/** A background refresh failed; the next one may succeed. */
	notice = $state('');
	conflict = $state(false);
	/** What was in the fields before the newer version replaced it. */
	recovered = $state('');
	/** Someone tried to go on, so missing fields are marked. */
	attempted = $state(false);
	stage = $state<WizardStage>();
	/** The last step opened so far. */
	furthest = $state(0);

	imported = $state.raw<QuoteImportResult>();
	/** Lines read from the sheet, before they become a part of the draft. */
	reviewed = $state<QuoteLine[]>([]);
	/** Rows of the sheet the lines come from. */
	sourceRows = $state<number[]>([]);
	mapping = $state(
		create(QuoteImportMappingSchema, {
			priceMode: QuotePriceMode.GROSS,
			firstRow: 2,
			lastRow: 2,
			nameColumn: 2,
			quantityColumn: 3,
			priceColumn: 4
		})
	);

	readonly id: string;
	readonly assistant: QuoteAssistant;
	readonly document: QuoteDocument;

	#go: (stage: WizardStage, editing?: boolean) => void | Promise<void>;
	#dirty = $state(false);
	#reviewedDirty = $state(false);
	#saving = $state(false);
	#saveFailed = $state(false);
	#workflow: QuoteWorkflowState | undefined;
	// eslint-disable-next-line svelte/prefer-svelte-reactivity -- never read by the screen
	#keys = new Map<string, string>();
	#edit = 0;
	#timer: ReturnType<typeof setTimeout> | undefined;
	#poll: ReturnType<typeof setInterval> | undefined;
	#saves: Promise<boolean> | undefined;
	#moves: Promise<void> = Promise.resolve();
	#refreshing = false;
	#resumed = false;
	#handledImport = '';
	#entered = '';
	#sheet: File | undefined;
	#disposed = false;

	constructor(id: string, go: (stage: WizardStage, editing?: boolean) => void | Promise<void>) {
		this.id = id;
		this.#go = go;
		this.assistant = new QuoteAssistant(this);
		this.document = new QuoteDocument(this);
	}

	readonly saveState = $derived.by((): 'clean' | 'dirty' | 'saving' | 'error' => {
		if (this.#saving) return 'saving';
		if (this.#saveFailed) return 'error';
		return this.#dirty || this.#reviewedDirty ? 'dirty' : 'clean';
	});
	/** Leaving now would lose something. */
	readonly unsaved = $derived.by(
		() => this.#dirty || this.#reviewedDirty || this.#saving || Boolean(this.recovered)
	);
	/** Made before the wizard: it can be read, not changed. */
	readonly old = $derived(Boolean(this.quote) && this.quote?.draft?.documentSchemaVersion !== 2);
	/** Lines from the sheet wait for a check. */
	readonly reviewing = $derived(this.imported?.status === 'succeeded' && !this.imported.applied);
	readonly lines = $derived(this.reviewing ? this.reviewed : (this.draft?.lines ?? []));
	readonly blocked = $derived.by(() => this.busy || this.moving || this.#saving);

	get dirty(): boolean {
		return this.#dirty;
	}

	get savedStage(): WizardStage {
		const saved = this.#workflow?.stage;
		if (isStage(saved)) return saved;
		return this.quote?.currentRevision ? 'summary' : 'review';
	}

	async start(): Promise<void> {
		this.failure = undefined;
		this.loaded = false;
		try {
			const { quote } = await getQuoteClient().getQuote({ quoteId: this.id });
			if (this.#disposed) return;
			if (!quote) throw new Error('Nie znaleziono tej wyceny.');
			this.adopt(quote);
			await this.document.loadRevisions(0);
			if (this.#disposed) return;
			this.refreshQuietly();
			if (this.old) void this.document.show(quote.currentRevision);
			else {
				void this.assistant.loadConversation();
				this.document.schedule();
			}
			this.#poll ??= setInterval(() => {
				const statuses = [this.imported?.status, this.assistant.operation?.status, ...this.document.statuses];
				if (!this.busy && shouldPollQuote(statuses, Boolean(this.notice))) this.refreshQuietly();
			}, REFRESH_MS);
		} catch (reason) {
			if (!this.#disposed) this.failure = reason;
		} finally {
			this.loaded = true;
		}
	}

	dispose(): void {
		this.#disposed = true;
		this.assistant.dispose();
		this.document.dispose();
		clearInterval(this.#poll);
		clearTimeout(this.#timer);
	}

	/** Called whenever the address shows a step; `resume` when it names none. */
	enter({ stage, editing }: WizardLocation, resume: boolean): void {
		const { quote } = this;
		if (!quote || this.old) return;
		this.stage = stage;
		this.furthest = Math.max(this.furthest, wizardStep(stage));
		if (quote.archived) {
			this.#present(quote.currentRevision, quote.draftVersion);
			return;
		}
		if (!this.#resumed) {
			this.#resumed = true;
			if (resume) {
				const saved = this.savedStage;
				void this.#go(saved);
				if (saved !== stage) return;
			}
		}
		if (stage === 'summary' && !quote.currentRevision) {
			void this.moveTo(quote.draft?.lines.length ? 'review' : 'import');
			return;
		}
		// The state of the import comes separately, so an empty draft alone proves nothing.
		if (stage === 'preview' && !quote.draft?.lines.length && !this.reviewing) {
			void this.moveTo('review', true);
			return;
		}
		if ((stage === 'preview' || stage === 'summary') && !editing)
			this.#present(stage === 'summary' ? quote.currentRevision : 0n, quote.draftVersion);
		else this.#entered = '';
		if (this.#workflow?.stage !== persistedStage(stage)) void this.#move(stage, editing, undefined, false);
		this.#checkImport();
	}

	/** The same key for a repeated attempt, so the server does the work once. */
	key(scope: string): string {
		let key = this.#keys.get(scope);
		if (!key) this.#keys.set(scope, (key = crypto.randomUUID()));
		return key;
	}

	forget(scope: string): void {
		this.#keys.delete(scope);
	}

	adopt(quote: Quote): void {
		this.quote = quote;
		this.#workflow ??= quote.workflow;
		this.draft = create(QuoteDraftSchema, quote.draft);
		this.#dirty = false;
		if (this.loaded) this.document.schedule();
		this.assistant.prepare();
	}

	/** Call after every change of a field of the draft. */
	changed(): void {
		this.#edit++;
		this.#dirty = true;
		for (const scope of this.#keys.keys()) if (!scope.startsWith('save:')) this.#keys.delete(scope);
		this.#saveLater(SAVE_AFTER_MS);
	}

	/** Call after every change of a line. */
	linesChanged(): void {
		if (!this.reviewing) return this.changed();
		this.#reviewedDirty = true;
		this.forget('apply');
	}

	addLine(): void {
		const line = create(QuoteLineSchema, { quantity: '1', unitPrice: '0' });
		if (this.reviewing) this.reviewed.push(line);
		else this.draft?.lines.push(line);
		this.linesChanged();
	}

	removeLine(index: number): void {
		if (this.reviewing) {
			this.reviewed.splice(index, 1);
			this.sourceRows.splice(index, 1);
		} else this.draft?.lines.splice(index, 1);
		this.linesChanged();
	}

	#saveLater(ms: number): void {
		clearTimeout(this.#timer);
		this.#timer = setTimeout(() => {
			// A line just added has no name yet; the server would refuse it.
			if (!this.busy && !this.conflict && complete(this.draft?.lines ?? [])) void this.save();
		}, ms);
	}

	save(): Promise<boolean> {
		if (this.#saves) return this.#saves;
		if (this.conflict) return Promise.resolve(false);
		const { draft, quote } = this;
		if (!this.#dirty || !draft || !quote) return Promise.resolve(true);
		const start = this.#edit;
		const expectedVersion = quote.draftVersion;
		const scope = `save:${expectedVersion}:${start}`;
		const payload = create(QuoteDraftSchema, $state.snapshot(draft) as QuoteDraft);
		this.#saving = true;
		this.#saveFailed = false;
		this.error = '';
		this.#saves = (async () => {
			try {
				const result = await getQuoteClient().saveDraft({
					quoteId: this.id,
					draft: payload,
					expectedVersion,
					idempotencyKey: this.key(scope)
				});
				this.forget(scope);
				if (this.#disposed) return false;
				if (!result.quote) throw new Error('Nie otrzymano potwierdzenia zapisu szkicu.');
				this.quote = result.quote;
				if (this.#edit !== start) return false;
				this.#dirty = false;
				this.document.schedule();
				return true;
			} catch (reason) {
				if (!this.#disposed) {
					this.#saveFailed = true;
					this.conflict = aborted(reason);
					this.error = quoteError(reason);
				}
				return false;
			} finally {
				this.#saving = false;
				this.#saves = undefined;
				if (!this.#disposed && this.#edit !== start && this.#dirty && !this.conflict)
					this.#saveLater(SAVE_AGAIN_AFTER_MS);
			}
		})();
		return this.#saves;
	}

	/** Saves until nothing typed is left out, also what was typed during an earlier save. */
	async flush(): Promise<boolean> {
		while (this.#dirty) {
			if (!(await this.save()) && (this.#saveFailed || this.conflict || this.#disposed)) return false;
		}
		return true;
	}

	/** Takes the version saved elsewhere and keeps a copy of what was typed here. */
	async loadNewer(): Promise<void> {
		if (!this.draft || this.#saving || this.busy) return;
		const start = this.#edit;
		const typed = draftText(this.draft);
		this.busy = true;
		try {
			const { quote } = await getQuoteClient().getQuote({ quoteId: this.id });
			if (!quote) throw new Error('Nie otrzymano nowszej wersji.');
			if (this.#edit !== start) throw new Error('Pola zmieniły się podczas wczytywania. Spróbuj ponownie.');
			clearTimeout(this.#timer);
			this.recovered = typed;
			this.conflict = this.#saveFailed = false;
			this.error = '';
			this.#keys.clear();
			this.#edit++;
			this.adopt(quote);
		} catch (reason) {
			this.error = quoteError(reason);
		} finally {
			this.busy = false;
		}
	}

	/** One change at a time: saves the draft, runs the action and reads what came of it. */
	async run(scope: string, action: (key: string) => Promise<void>, flush = true): Promise<void> {
		if (this.busy) return;
		this.busy = true;
		this.error = '';
		try {
			if (flush && !(await this.flush())) return;
			await action(this.key(scope));
			this.forget(scope);
			if (!this.#disposed) await this.refresh();
		} catch (reason) {
			if (this.#disposed) return;
			if (aborted(reason)) this.conflict = this.#saveFailed = true;
			this.error = quoteError(reason);
		} finally {
			this.busy = false;
		}
	}

	async upload(sheet: File): Promise<void> {
		if (this.#reviewedDirty && !(await this.applyImport())) return;
		if (this.#sheet !== sheet) this.forget('upload');
		this.#sheet = sheet;
		await this.run('upload', async (idempotencyKey) => {
			if (!this.quote) return;
			const problem = sheetProblem(sheet);
			if (problem) throw new Error(problem);
			await getQuoteClient().uploadQuoteXlsx({
				quoteId: this.id,
				expectedVersion: this.quote.draftVersion,
				idempotencyKey,
				xlsx: new Uint8Array(await sheet.arrayBuffer())
			});
		});
	}

	remap(): Promise<void> {
		return this.run('remap', async (idempotencyKey) => {
			if (!this.quote || !this.imported) return;
			await getQuoteClient().remapQuoteImport({
				quoteId: this.id,
				importId: this.imported.id,
				expectedVersion: this.quote.draftVersion,
				idempotencyKey,
				mapping: { ...$state.snapshot(this.mapping), priceMode: QuotePriceMode.GROSS }
			});
		});
	}

	/** Makes the checked lines a part of the draft. The sheet always holds gross prices. */
	async applyImport(): Promise<boolean> {
		if (!this.reviewing) return true;
		let applied = false;
		await this.run('apply', async (idempotencyKey) => {
			if (!this.quote || !this.imported) return;
			const { quote } = await getQuoteClient().applyImport({
				quoteId: this.id,
				importId: this.imported.id,
				resultVersion: this.imported.resultVersion,
				expectedVersion: this.quote.draftVersion,
				idempotencyKey,
				reviewedLines: $state.snapshot(this.reviewed) as QuoteLine[],
				priceMode: QuotePriceMode.GROSS
			});
			if (!quote) return;
			this.adopt(quote);
			this.#reviewedDirty = false;
			this.imported = { ...this.imported, applied: true };
			applied = true;
		});
		return applied;
	}

	moveTo(stage: WizardStage, editing = false): Promise<boolean> {
		return this.#move(stage, editing);
	}

	/** Checks the data and goes on, with the assistant or without it. */
	async continueWith(ai: boolean): Promise<void> {
		if (this.blocked) return;
		this.moving = true;
		this.attempted = true;
		this.error = '';
		try {
			if (!(await this.flush()) || !(await this.applyImport()) || !this.draft) return;
			if (!this.draft.lines.length) {
				this.error = 'Dodaj przynajmniej jedną pozycję.';
				return;
			}
			if (!this.draft.title.trim() || !this.draft.client.trim() || !this.draft.documentDate) {
				this.error = 'Uzupełnij nazwę wyceny, klienta i datę.';
				return;
			}
			if ((await this.#move(ai ? 'agent' : 'preview', false, ai ? 'yes' : 'no')) && ai) await this.assistant.start();
		} finally {
			this.moving = false;
		}
	}

	async finishEditing(): Promise<void> {
		if (!(await this.flush()) || !(await this.applyImport())) return;
		await this.moveTo(this.stage ?? 'review');
	}

	/** Gives the quote its number, or its next revision. */
	async approve(): Promise<boolean> {
		let approved = false;
		await this.run('publish', async (idempotencyKey) => {
			if (!this.quote || !this.document.current) return;
			const request = { quoteId: this.id, expectedVersion: this.quote.draftVersion, idempotencyKey };
			const { quote } = this.quote.currentRevision
				? await getQuoteClient().publishQuoteRevision(request)
				: await getQuoteClient().approveQuote(request);
			if (!quote) throw new Error('Nie otrzymano potwierdzenia zatwierdzenia wyceny.');
			approved = true;
			this.adopt(quote);
			await this.document.loadRevisions(0);
			await this.moveTo('summary');
		});
		return approved;
	}

	async setArchived(archived: boolean): Promise<boolean> {
		let done = false;
		await this.run(archived ? 'archive' : 'restore', async (idempotencyKey) => {
			if (!this.quote) return;
			const request = { quoteId: this.id, expectedVersion: this.quote.draftVersion, idempotencyKey };
			const { quote } = archived
				? await getQuoteClient().archiveQuote(request)
				: await getQuoteClient().restoreQuote(request);
			if (!quote) return;
			this.adopt(quote);
			done = true;
		});
		return done;
	}

	async refresh(): Promise<void> {
		if (!this.quote || this.#disposed || this.#refreshing) return;
		this.#refreshing = true;
		try {
			const reads = this.old
				? [this.document.refresh()]
				: [this.#readImport(), this.assistant.refresh(), this.document.refresh()];
			const failed = (await Promise.allSettled(reads)).find((result) => result.status === 'rejected');
			if (!this.#disposed) this.notice = failed ? quoteError(failed.reason) : '';
		} finally {
			this.#refreshing = false;
		}
	}

	refreshQuietly(): void {
		void this.refresh();
	}

	async #readImport(): Promise<void> {
		const result = (await optional(getQuoteClient().getImportResult({ quoteId: this.id })))?.result;
		if (!result || this.#disposed) return;
		const { imported } = this;
		if (
			result.id !== imported?.id ||
			result.resultVersion !== imported.resultVersion ||
			result.status !== imported.status
		) {
			const read = result.lines.flatMap(({ line, sourceRow }) => (line ? [{ line, sourceRow }] : []));
			this.reviewed = read.map(({ line }) => line);
			this.sourceRows = read.map(({ sourceRow }) => sourceRow);
			this.#reviewedDirty = false;
			if (result.mapping) this.mapping = result.mapping;
		}
		this.imported = result;
		this.#checkImport();
	}

	/** Opens the check once, right after the sheet was read. */
	#checkImport(): void {
		if (!this.stage || !this.imported || !this.reviewing) return;
		const key = `${this.imported.id}:${this.imported.resultVersion}`;
		if (this.#handledImport === key) return;
		this.#handledImport = key;
		if (this.stage === 'import') void this.moveTo('review');
	}

	#present(revision: bigint, draftVersion: bigint): void {
		const key = `${revision}:${draftVersion}`;
		if (this.#entered === key) return;
		this.#entered = key;
		void this.document.show(revision);
	}

	/** Moves wait for each other, so the steps are saved in the order they were chosen. */
	#move(stage: WizardStage, editing: boolean, aiChoice?: string, navigate = true): Promise<boolean> {
		const move = this.#moves.then(async () => {
			if (!this.quote || this.#disposed) return false;
			if (!(await this.flush())) return false;
			if (navigate && this.#reviewedDirty && !(await this.applyImport())) return false;
			const wanted = { stage: persistedStage(stage), aiChoice: aiChoice ?? this.#workflow?.aiChoice ?? 'undecided' };
			try {
				if (this.#workflow?.stage !== wanted.stage || this.#workflow.aiChoice !== wanted.aiChoice) {
					const { workflow } = await getQuoteClient().saveQuoteWorkflow({
						quoteId: this.id,
						expectedVersion: this.#workflow?.version ?? 0n,
						workflow: wanted
					});
					if (!workflow) throw new Error('Nie otrzymano potwierdzenia zapisu etapu wyceny.');
					if (this.#disposed) return false;
					this.#workflow = workflow;
				}
				if (navigate) {
					this.error = '';
					await this.#go(stage, editing);
				}
				return true;
			} catch (reason) {
				if (!this.#disposed) this.error = quoteError(reason);
				// The step may have been saved although the answer got lost. Learn its version,
				// but let the person press again before any paid work starts.
				try {
					const latest = await getQuoteClient().getQuote({ quoteId: this.id });
					if (!this.#disposed && latest.quote) this.#workflow = latest.quote.workflow;
				} catch {
					// The first error stays on the screen.
				}
				return false;
			}
		});
		this.#moves = move.then(
			() => undefined,
			() => undefined
		);
		return move;
	}
}
