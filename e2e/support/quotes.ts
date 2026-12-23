import { create, fromBinary, toBinary, type DescMessage, type MessageInitShape } from '@bufbuild/protobuf';
import type { Page, Route } from 'playwright/test';
import * as pb from '../../src/lib/gen/unisource/v2/quotes_pb.js';
import { pdfFile } from './pdf.js';

type Failure = { code: 'permission_denied' | 'unavailable' | 'aborted' | 'invalid_argument' | 'not_found'; message: string };
const STATUS = { permission_denied: 403, unavailable: 503, aborted: 409, invalid_argument: 400, not_found: 404 };

const HEADERS = {
	'access-control-allow-origin': '*',
	'access-control-allow-headers': '*',
	'access-control-allow-methods': 'POST, OPTIONS'
};

export const line = (name: string, quantity: string, unitPrice: string, description = '') =>
	create(pb.QuoteLineSchema, { name, quantity, unitPrice, description });

export function quote(
	id: string,
	fields: MessageInitShape<typeof pb.QuoteSchema> = {},
	draft: MessageInitShape<typeof pb.QuoteDraftSchema> = {}
): pb.Quote {
	return create(pb.QuoteSchema, {
		id,
		draftVersion: 1n,
		...fields,
		draft: create(pb.QuoteDraftSchema, {
			title: 'Domofon w bramie',
			client: 'Wspólnota Lipowa 4',
			documentDate: '2026-12-08',
			documentSchemaVersion: 2,
			priceMode: pb.QuotePriceMode.GROSS,
			lines: [line('Panel z kamerą', '1', '1290'), line('Unifon głośnomówiący', '12', '185')],
			...draft
		})
	});
}

/** A quotes server in memory; it speaks the real binary protocol. */
export class FakeQuotes {
	quotes: pb.Quote[];
	/** What the next sheet turns into. */
	sheet: MessageInitShape<typeof pb.QuoteImportResultSchema> = {
		status: 'succeeded',
		baseTotal: '640',
		lines: [
			{ sourceRow: 4, line: line('Elektrozaczep', '2', '145') },
			{ sourceRow: 7, line: line('Zasilacz', '1', '350') }
		]
	};
	/** What the assistant writes; taken one by one, the last one stays. */
	proposals: MessageInitShape<typeof pb.GetQuoteOperationResponseSchema>[] = [
		{ status: 'succeeded', proposedScopeSections: [{ heading: 'Montaż', body: 'Wymiana **panelu** przy bramie.' }] }
	];
	/** What the assistant says next to a proposal. */
	reply = 'Przygotowałem <b>propozycję</b>.';
	/** Keeps the assistant at work until it is stopped. */
	endless = false;
	/** The state of each PDF: of the draft (`0`) or of a revision. */
	pdf: (revision: bigint) => string = () => 'succeeded';
	/** Calls that end with an error. */
	readonly failures = new Map<string, Failure>();
	readonly calls: string[] = [];
	/** Holds the answer to these calls until released. */
	readonly held = new Map<string, Promise<void>>();

	#imports = new Map<string, pb.QuoteImportResult>();
	#operations: pb.GetQuoteOperationResponse[] = [];
	#messages: pb.QuoteAgentMessage[] = [];
	#revisions: pb.QuoteRevisionInfo[] = [];
	#documents = new Set<string>();

	constructor(quotes: pb.Quote[] = []) {
		this.quotes = quotes;
		for (const { currentRevision } of quotes)
			for (let revision = 1n; revision <= currentRevision; revision++) this.#publish(revision);
	}

	async install(page: Page): Promise<this> {
		await page.route('http://localhost:8788/**', (route) => this.#answer(route));
		await page.route('https://pdf.example/**', (route) =>
			route.fulfill({
				headers: { 'access-control-allow-origin': '*' },
				contentType: 'application/pdf',
				body: pdfFile(2, new URL(route.request().url()).pathname.slice(1))
			})
		);
		return this;
	}

	/** Holds the answers to a call; the result lets them go. */
	hold(method: string): () => void {
		const { promise, resolve } = Promise.withResolvers<void>();
		this.held.set(method, promise);
		return () => {
			this.held.delete(method);
			resolve();
		};
	}

	count(method: string): number {
		return this.calls.filter((call) => call === method).length;
	}

	#publish(revision: bigint): void {
		this.#revisions.unshift(
			create(pb.QuoteRevisionInfoSchema, { revision, templateVersion: '5', publishedAt: `2026-12-${String(8n + revision).padStart(2, '0')}T12:00:00Z` })
		);
	}

	async #answer(route: Route): Promise<void> {
		const request = route.request();
		if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: HEADERS });
		const method = request.url().split('/').at(-1)!;
		this.calls.push(method);
		await this.held.get(method);
		const fail = ({ code, message }: Failure) =>
			// The page may be gone by now.
			route.fulfill({ status: STATUS[code], headers: HEADERS, json: { code, message } }).catch(() => {});
		const failure = this.failures.get(method);
		if (failure) return fail(failure);
		const read = <S extends DescMessage>(schema: S) => fromBinary(schema, request.postDataBuffer() ?? new Uint8Array());
		const reply = <S extends DescMessage>(schema: S, value: MessageInitShape<S>) =>
			route
				.fulfill({ headers: { ...HEADERS, 'content-type': 'application/proto' }, body: Buffer.from(toBinary(schema, create(schema, value))) })
				.catch(() => {});
		const missing = () => fail({ code: 'not_found', message: 'missing' });
		const find = (id: string) => this.quotes.find((item) => item.id === id);

		switch (method) {
			case 'ListQuotes': {
				const { archived, pageOffset, pageSize } = read(pb.ListQuotesRequestSchema);
				const all = this.quotes.filter((item) => item.archived === archived);
				return reply(pb.ListQuotesResponseSchema, { quotes: all.slice(pageOffset, pageOffset + pageSize) });
			}
			case 'CreateQuote': {
				const { draft } = read(pb.CreateQuoteRequestSchema);
				const made = quote(`wycena-${this.quotes.length + 1}`, {}, { client: '', lines: [], ...draft, documentDate: '2026-12-22' });
				this.quotes.unshift(made);
				return reply(pb.CreateQuoteResponseSchema, { quote: made });
			}
			case 'GetQuote': {
				const found = find(read(pb.GetQuoteRequestSchema).quoteId);
				return found ? reply(pb.GetQuoteResponseSchema, { quote: found }) : fail({ code: 'not_found', message: 'quote not found' });
			}
			case 'SaveDraft': {
				const { quoteId, draft, expectedVersion } = read(pb.SaveDraftRequestSchema);
				const found = find(quoteId)!;
				if (found.draftVersion !== expectedVersion) return fail({ code: 'aborted', message: 'draft version changed' });
				if (draft!.lines.some(({ name }) => !name.trim())) return fail({ code: 'invalid_argument', message: 'invalid line name' });
				if (draft!.lines.some(({ quantity }) => !(Number(quantity.replace(',', '.')) > 0)))
					return fail({ code: 'invalid_argument', message: 'invalid quantity' });
				Object.assign(found, { draft, draftVersion: expectedVersion + 1n });
				return reply(pb.SaveDraftResponseSchema, { quote: found });
			}
			case 'SaveQuoteWorkflow': {
				const { quoteId, expectedVersion, workflow } = read(pb.SaveQuoteWorkflowRequestSchema);
				const found = find(quoteId)!;
				if ((found.workflow?.version ?? 0n) !== expectedVersion) return fail({ code: 'aborted', message: 'workflow version changed' });
				found.workflow = create(pb.QuoteWorkflowStateSchema, { ...workflow, version: expectedVersion + 1n });
				return reply(pb.SaveQuoteWorkflowResponseSchema, { workflow: found.workflow });
			}
			case 'ArchiveQuote':
			case 'RestoreQuote': {
				const found = find(read(pb.ArchiveQuoteRequestSchema).quoteId);
				if (!found) return missing();
				found.archived = method === 'ArchiveQuote';
				return reply(pb.ArchiveQuoteResponseSchema, { quote: found });
			}
			case 'DeleteQuote': {
				const { quoteId, expectedVersion } = read(pb.DeleteQuoteRequestSchema);
				const found = find(quoteId);
				if (!found) return missing();
				if (found.draftVersion !== expectedVersion) return fail({ code: 'aborted', message: 'draft version changed' });
				this.quotes = this.quotes.filter((item) => item !== found);
				return reply(pb.DeleteQuoteResponseSchema, {});
			}
			case 'UploadQuoteXlsx':
			case 'RemapQuoteImport': {
				const { quoteId } = method === 'UploadQuoteXlsx' ? read(pb.UploadQuoteXlsxRequestSchema) : read(pb.RemapQuoteImportRequestSchema);
				const before = this.#imports.get(quoteId);
				const id = `import-${Number(before?.id.split('-')[1] ?? 0) + 1}`;
				this.#imports.set(quoteId, create(pb.QuoteImportResultSchema, { id, resultVersion: 1n, ...this.sheet }));
				return reply(pb.UploadQuoteXlsxResponseSchema, { importId: id });
			}
			case 'GetImportResult': {
				const result = this.#imports.get(read(pb.GetImportResultRequestSchema).quoteId);
				return result ? reply(pb.GetImportResultResponseSchema, { result }) : missing();
			}
			case 'ApplyImport': {
				const { quoteId, reviewedLines } = read(pb.ApplyImportRequestSchema);
				const found = find(quoteId)!;
				found.draft!.lines = reviewedLines;
				found.draftVersion++;
				this.#imports.get(quoteId)!.applied = true;
				return reply(pb.ApplyImportResponseSchema, { quote: found });
			}
			case 'GenerateQuoteText':
			case 'SendQuoteAgentMessage': {
				const { quoteId, message } = read(pb.SendQuoteAgentMessageRequestSchema);
				const operationId = `praca-${this.#operations.length + 1}`;
				this.#operations.push(
					create(pb.GetQuoteOperationResponseSchema, {
						operationId,
						status: 'running',
						draftVersion: find(quoteId)!.draftVersion,
						partialText: 'Piszę o panelu',
						lastEventSequence: 1n,
						events: [{ sequence: 1n, kind: 'search', text: 'Sprawdza stronę producenta', url: 'https://producent.example/panel', title: 'Karta panelu' }]
					})
				);
				if (method === 'SendQuoteAgentMessage') this.#say('user', message);
				return reply(pb.GenerateQuoteTextResponseSchema, { operationId });
			}
			case 'GetQuoteOperation': {
				const operation = this.#operations.at(-1);
				return operation ? reply(pb.GetQuoteOperationResponseSchema, operation) : missing();
			}
			case 'WatchQuoteOperation': {
				const operation = this.#operations.at(-1)!;
				const parts = [envelope(operation)];
				if (!this.endless && operation.status === 'running') {
					const next = this.proposals.length > 1 ? this.proposals.shift()! : this.proposals[0];
					const { status, proposedScopeSections, proposedLineTexts } = create(pb.GetQuoteOperationResponseSchema, next);
					Object.assign(operation, { status, proposedScopeSections, proposedLineTexts, partialText: '' });
					this.#say('assistant', this.reply);
					parts.push(envelope(operation));
				}
				parts.push(frame(Buffer.from('{}'), 2));
				return route
					.fulfill({ headers: { ...HEADERS, 'content-type': 'application/connect+proto' }, body: Buffer.concat(parts) })
					.catch(() => {});
			}
			case 'CancelQuoteAgentTurn': {
				const operation = this.#operations.at(-1)!;
				operation.status = 'cancelled';
				return reply(pb.CancelQuoteAgentTurnResponseSchema, { operation });
			}
			case 'GetQuoteConversation':
				return reply(pb.GetQuoteConversationResponseSchema, { messages: this.#messages });
			case 'ApplyQuoteText': {
				const { quoteId } = read(pb.ApplyQuoteTextRequestSchema);
				const found = find(quoteId)!;
				const { proposedScopeSections, proposedLineTexts } = this.#operations.at(-1)!;
				if (proposedScopeSections.length) found.draft!.scopeSections = proposedScopeSections;
				for (const { lineIndex, name, description } of proposedLineTexts) Object.assign(found.draft!.lines[lineIndex], { name, description });
				found.draftVersion++;
				return reply(pb.ApplyQuoteTextResponseSchema, { quote: found });
			}
			case 'GenerateDraftPdf': {
				const { quoteId, expectedVersion, proposalOperationId } = read(pb.GenerateDraftPdfRequestSchema);
				this.#documents.add(proposalOperationId || `${quoteId}:${expectedVersion}`);
				return reply(pb.GenerateDraftPdfResponseSchema, { quote: find(quoteId) });
			}
			case 'RetryQuotePdf': {
				const { quoteId } = read(pb.RetryQuotePdfRequestSchema);
				this.pdf = () => 'succeeded';
				return reply(pb.RetryQuotePdfResponseSchema, { quote: find(quoteId) });
			}
			case 'GetQuotePdf': {
				const { quoteId, revision, draftVersion, proposalOperationId } = read(pb.GetQuotePdfRequestSchema);
				const name = proposalOperationId || `${quoteId}:${draftVersion}`;
				if (!revision && !this.#documents.has(name)) return missing();
				const status = this.pdf(revision);
				return reply(pb.GetQuotePdfResponseSchema, {
					status,
					revision,
					proposalOperationId,
					templateVersion: '5',
					draftVersion: proposalOperationId ? this.#operations.at(-1)!.draftVersion : draftVersion,
					url: status === 'succeeded' ? `https://pdf.example/${revision ? `rewizja-${revision}` : 'szkic'}` : ''
				});
			}
			case 'ApproveQuote':
			case 'PublishQuoteRevision': {
				const found = find(read(pb.ApproveQuoteRequestSchema).quoteId)!;
				found.number ||= 'W/014/2026';
				found.currentRevision++;
				this.#publish(found.currentRevision);
				return reply(pb.ApproveQuoteResponseSchema, { quote: found });
			}
			case 'ListQuoteRevisions':
				return reply(pb.ListQuoteRevisionsResponseSchema, { revisions: this.#revisions });
			case 'GetQuotePreview': {
				const { revision } = read(pb.GetQuotePreviewRequestSchema);
				return reply(pb.GetQuotePreviewResponseSchema, {
					html: `<!doctype html><html><head></head><body><h1>Stara wycena, wersja ${revision}</h1><script>parent.document.title='włamanie'</script></body></html>`
				});
			}
			default:
				throw new Error(`Unexpected request ${request.url()}`);
		}
	}

	#say(role: string, text: string): void {
		this.#messages.push(create(pb.QuoteAgentMessageSchema, { id: BigInt(this.#messages.length + 1), role, text }));
	}
}

function frame(bytes: Uint8Array, flag = 0): Buffer {
	const head = Buffer.alloc(5);
	head[0] = flag;
	head.writeUInt32BE(bytes.length, 1);
	return Buffer.concat([head, bytes]);
}

function envelope(operation: pb.GetQuoteOperationResponse): Buffer {
	const schema = pb.WatchQuoteOperationResponseSchema;
	return frame(toBinary(schema, create(schema, { operation })));
}
