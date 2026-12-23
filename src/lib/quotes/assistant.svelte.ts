import { getQuoteClient } from '#lib/api.js';
import type { GetQuoteOperationResponse, QuoteAgentMessage } from '#lib/gen/unisource/v2/quotes_pb.js';
import type { QuoteDraftSession } from './draft-session.svelte.js';
import { isMissing, isPending, optional, quoteError } from './ui.js';

/** Writes the description of a quote. Its work is paid for, so only a press of a button starts it. */
export class QuoteAssistant {
	operation = $state.raw<GetQuoteOperationResponse>();
	messages = $state.raw<QuoteAgentMessage[]>([]);

	#session: QuoteDraftSession;
	#dismissed = $state('');
	#watching = '';
	#abort: AbortController | undefined;
	#disposed = false;

	constructor(session: QuoteDraftSession) {
		this.#session = session;
	}

	readonly active = $derived(isPending(this.operation?.status));
	readonly proposal = $derived.by(() => {
		const { operation } = this;
		if (operation?.status !== 'succeeded' || operation.operationId === this.#dismissed) return;
		return operation.proposedScopeSections.length || operation.proposedLineTexts.length ? operation : undefined;
	});
	/** The draft changed after the assistant had read it. */
	readonly stale = $derived.by(
		() => this.#session.saveState !== 'clean' || this.proposal?.draftVersion !== this.#session.quote?.draftVersion
	);

	dispose(): void {
		this.#disposed = true;
		this.#abort?.abort();
	}

	start(): Promise<void> {
		const { id } = this.#session;
		return this.#session.run('generate', async (idempotencyKey) => {
			const { quote } = this.#session;
			if (!quote) return;
			const { operationId } = await getQuoteClient().generateQuoteText({
				quoteId: id,
				expectedVersion: quote.draftVersion,
				idempotencyKey
			});
			await this.#follow(operationId);
		});
	}

	async send(text: string): Promise<boolean> {
		if (!this.#session.quote || this.active) return false;
		let sent = false;
		await this.#session.run('agent-message', async (idempotencyKey) => {
			const { id, quote } = this.#session;
			if (!quote) return;
			const { operationId } = await getQuoteClient().sendQuoteAgentMessage({
				quoteId: id,
				expectedVersion: quote.draftVersion,
				idempotencyKey,
				message: text
			});
			sent = true;
			await this.#follow(operationId);
		});
		return sent;
	}

	async stop(): Promise<void> {
		if (!this.operation) return;
		try {
			const { operation } = await getQuoteClient().cancelQuoteAgentTurn({
				quoteId: this.#session.id,
				operationId: this.operation.operationId
			});
			if (operation) this.#set(operation);
			await this.loadConversation();
		} catch (reason) {
			this.#session.error = quoteError(reason);
		}
	}

	apply(): Promise<void> {
		return this.#session.run(
			'apply-text',
			async (idempotencyKey) => {
				const { proposal } = this;
				const { id, quote } = this.#session;
				if (!quote || !proposal || this.stale) return;
				const result = await getQuoteClient().applyQuoteText({
					quoteId: id,
					operationId: proposal.operationId,
					expectedVersion: quote.draftVersion,
					idempotencyKey,
					applyLineTexts: true
				});
				this.#dismissed = proposal.operationId;
				if (!result.quote) return;
				this.#session.adopt(result.quote);
				if (this.#session.stage === 'agent') await this.#session.moveTo('preview');
			},
			false
		);
	}

	async loadConversation(): Promise<void> {
		if (this.#session.old) return;
		try {
			const { messages } = await getQuoteClient().getQuoteConversation({ quoteId: this.#session.id });
			if (!this.#disposed) this.messages = messages;
		} catch (reason) {
			if (!isMissing(reason) && !this.#disposed) this.#session.notice = quoteError(reason);
		}
	}

	async refresh(): Promise<void> {
		const latest = await optional(getQuoteClient().getQuoteOperation({ quoteId: this.#session.id }));
		if (this.#disposed) return;
		// The stream knows more than this answer while it is open.
		const streamed = this.#watching && this.operation?.operationId === latest?.operationId;
		if (!(streamed && isPending(latest?.status))) this.#set(latest);
		if (this.operation && this.active) void this.#watch(this.operation.operationId);
	}

	/** Prepares the PDF of a proposal that can still be applied. */
	prepare(): void {
		const { proposal } = this;
		if (proposal && proposal.draftVersion === this.#session.quote?.draftVersion && !this.#session.quote.archived)
			void this.#session.document.prepareProposal(proposal.operationId, proposal.draftVersion);
	}

	#set(operation: GetQuoteOperationResponse | undefined): void {
		this.operation = operation;
		this.prepare();
	}

	async #follow(operationId: string): Promise<void> {
		this.#set(await getQuoteClient().getQuoteOperation({ quoteId: this.#session.id, operationId }));
		void this.#watch(operationId);
		await this.loadConversation();
	}

	async #watch(operationId: string): Promise<void> {
		if (this.#watching === operationId || this.#disposed) return;
		this.#abort?.abort();
		const controller = new AbortController();
		this.#abort = controller;
		this.#watching = operationId;
		try {
			const known = this.operation?.operationId === operationId ? this.operation : undefined;
			const stream = getQuoteClient().watchQuoteOperation(
				{ quoteId: this.#session.id, operationId, afterSequence: known?.lastEventSequence ?? 0n },
				{ signal: controller.signal }
			);
			for await (const { operation: update } of stream) {
				if (this.#disposed || controller.signal.aborted) return;
				if (!update) continue;
				const before = this.operation?.operationId === update.operationId ? this.operation.events : [];
				const events = [...before, ...update.events].filter(
					(event, index, all) => all.findIndex(({ sequence }) => sequence === event.sequence) === index
				);
				this.#set({ ...update, events });
				if (!isPending(update.status)) {
					this.#session.refreshQuietly();
					void this.loadConversation();
					return;
				}
			}
		} catch {
			// The regular refresh connects again after a network failure.
		} finally {
			if (this.#abort === controller) {
				this.#watching = '';
				this.#abort = undefined;
			}
		}
	}
}
