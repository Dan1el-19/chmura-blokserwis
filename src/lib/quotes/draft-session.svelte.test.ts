import { create, type MessageInitShape } from '@bufbuild/protobuf';
import { Code, ConnectError } from '@connectrpc/connect';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import {
	GetQuoteOperationResponseSchema,
	QuoteImportResultSchema,
	QuotePriceMode,
	QuoteDraftSchema,
	QuoteLineSchema,
	QuoteSchema,
	QuoteVatKind
} from '#lib/gen/unisource/v2/quotes_pb.js';
import { QuoteDraftSession } from './draft-session.svelte.js';
import type { WizardStage } from './wizard-state.js';

const api = vi.hoisted(() => ({
	getQuote: vi.fn(),
	saveDraft: vi.fn(),
	approveQuote: vi.fn(),
	publishQuoteRevision: vi.fn(),
	archiveQuote: vi.fn(),
	getImportResult: vi.fn(),
	uploadQuoteXlsx: vi.fn(),
	remapQuoteImport: vi.fn(),
	applyImport: vi.fn(),
	listQuoteRevisions: vi.fn(),
	getQuotePreview: vi.fn(),
	getQuotePdf: vi.fn(),
	generateDraftPdf: vi.fn(),
	retryQuotePdf: vi.fn(),
	saveQuoteWorkflow: vi.fn(),
	getQuoteOperation: vi.fn(),
	getQuoteConversation: vi.fn(),
	generateQuoteText: vi.fn(),
	sendQuoteAgentMessage: vi.fn(),
	applyQuoteText: vi.fn(),
	watchQuoteOperation: vi.fn()
}));
vi.mock('#lib/api.js', () => ({ getQuoteClient: () => api }));

const missing = () => new ConnectError('missing', Code.NotFound);
const operation = (init: MessageInitShape<typeof GetQuoteOperationResponseSchema>) =>
	create(GetQuoteOperationResponseSchema, init);

function quote(init: MessageInitShape<typeof QuoteSchema> = {}, draft: Record<string, unknown> = {}) {
	return create(QuoteSchema, {
		id: 'quote-1',
		draftVersion: 1n,
		...init,
		draft: create(QuoteDraftSchema, {
			title: 'Kontrola dostępu',
			client: 'Klient',
			documentDate: '2026-11-16',
			documentSchemaVersion: 2,
			priceMode: QuotePriceMode.GROSS,
			lines: [create(QuoteLineSchema, { name: 'Zwora', quantity: '1', unitPrice: '330' })],
			...draft
		})
	});
}

const sheet = (init: MessageInitShape<typeof QuoteImportResultSchema> = {}) => ({
	result: create(QuoteImportResultSchema, {
		id: 'import-1',
		status: 'succeeded',
		resultVersion: 1n,
		lines: [{ sourceRow: 2, line: { name: 'Kamera', quantity: '2', unitPrice: '20' } }],
		...init
	})
});

const pdf = (init: Record<string, unknown> = {}) => ({
	status: 'succeeded',
	revision: 0n,
	draftVersion: 1n,
	templateVersion: '4',
	url: 'https://storage.example/file',
	...init
});
const file = () => new Response('%PDF-1.7\n', { status: 200 });

let session: QuoteDraftSession;
const go = vi.fn<(stage: WizardStage, editing?: boolean) => void>();

/** Opens the quote on a step, the way a page does it. */
async function open(stage: WizardStage = 'review', editing = false, resume = false) {
	session = new QuoteDraftSession('quote-1', go);
	await session.start();
	session.enter({ stage, editing }, resume);
	return session;
}

function type(title: string) {
	session.draft!.title = title;
	session.changed();
}

beforeEach(() => {
	vi.resetAllMocks();
	api.getQuote.mockResolvedValue({ quote: quote() });
	api.saveDraft.mockImplementation(async ({ draft, expectedVersion }) => ({
		quote: create(QuoteSchema, { id: 'quote-1', draftVersion: expectedVersion + 1n, draft })
	}));
	api.getImportResult.mockRejectedValue(missing());
	api.getQuoteOperation.mockRejectedValue(missing());
	api.getQuotePdf.mockRejectedValue(missing());
	api.getQuotePreview.mockResolvedValue({ html: '' });
	api.getQuoteConversation.mockResolvedValue({ messages: [] });
	api.listQuoteRevisions.mockResolvedValue({ revisions: [] });
	api.watchQuoteOperation.mockImplementation(async function* () {});
	api.saveQuoteWorkflow.mockImplementation(async ({ workflow, expectedVersion }) => ({
		workflow: { ...workflow, version: expectedVersion + 1n }
	}));
	vi.stubGlobal('fetch', vi.fn(async () => file()));
});

afterEach(() => {
	session?.dispose();
	vi.unstubAllGlobals();
});

it('saves by itself a moment after a change', async () => {
	await open();
	type('Nowa nazwa');
	expect(session.saveState).toBe('dirty');
	await expect.poll(() => session.saveState).toBe('clean');
	expect(api.saveDraft).toHaveBeenCalledOnce();
	expect(session.quote?.draftVersion).toBe(2n);
});

it('keeps typed values after someone else changed the quote', async () => {
	api.saveDraft.mockRejectedValue(new ConnectError('draft changed', Code.Aborted));
	await open();
	type('Moja lokalna zmiana');
	expect(await session.save()).toBe(false);
	expect(session.conflict).toBe(true);
	expect(session.saveState).toBe('error');
	expect(session.error).toContain('Twoje zmiany zostają w polach');
	expect(session.draft?.title).toBe('Moja lokalna zmiana');
	expect(await session.save()).toBe(false);
	expect(api.saveDraft).toHaveBeenCalledOnce();
});

it('keeps a copy of typed values when it loads the newer version', async () => {
	api.saveDraft.mockRejectedValue(new ConnectError('draft changed', Code.Aborted));
	await open();
	type('Moja wersja');
	await session.save();
	api.getQuote.mockResolvedValue({ quote: quote({ draftVersion: 2n }, { title: 'Wersja serwera' }) });
	await session.loadNewer();
	expect(session.draft?.title).toBe('Wersja serwera');
	expect(session.recovered).toContain('Moja wersja');
	expect(session.conflict).toBe(false);
	expect(session.unsaved).toBe(true);
});

it('repeats a failed save with the same key', async () => {
	api.saveDraft.mockRejectedValueOnce(new Error('Brak połączenia'));
	await open();
	type('Zmiana');
	expect(await session.save()).toBe(false);
	expect(session.saveState).toBe('error');
	expect(await session.save()).toBe(true);
	expect(session.saveState).toBe('clean');
	const [first, second] = api.saveDraft.mock.calls.map(([request]) => request.idempotencyKey);
	expect(second).toBe(first);
});

it('waits with saving until a new line has a name', async () => {
	await open('preview', true);
	session.addLine();
	await new Promise((resolve) => setTimeout(resolve, 1000));
	expect(api.saveDraft).not.toHaveBeenCalled();
	expect(session.saveState).toBe('dirty');
	session.lines[1].name = 'Uchwyt';
	session.linesChanged();
	await expect.poll(() => session.saveState).toBe('clean');
	expect(api.saveDraft).toHaveBeenCalledOnce();
});

it('does not take an empty answer for a saved draft', async () => {
	api.saveDraft.mockResolvedValue({});
	await open();
	type('Zmiana');
	expect(await session.save()).toBe(false);
	expect(session.saveState).toBe('error');
});

it('saves what was typed during an earlier save before it moves on', async () => {
	let finish!: () => void;
	api.saveDraft.mockImplementationOnce(
		({ draft }) =>
			new Promise((resolve) => {
				finish = () => resolve({ quote: create(QuoteSchema, { id: 'quote-1', draftVersion: 2n, draft }) });
			})
	);
	await open('preview', true);
	type('Pierwsza zmiana');
	void session.save();
	type('Druga zmiana');
	const leaving = session.finishEditing();
	finish();
	await leaving;
	expect(api.saveDraft).toHaveBeenCalledTimes(2);
	expect(api.saveDraft.mock.calls[1][0]).toMatchObject({ expectedVersion: 2n, draft: { title: 'Druga zmiana' } });
	expect(session.draft?.title).toBe('Druga zmiana');
	expect(go).toHaveBeenLastCalledWith('preview', false);
});

it('keeps net prices of a quote that has them', async () => {
	api.getQuote.mockResolvedValue({ quote: quote({}, { priceMode: QuotePriceMode.NET }) });
	await open();
	type('Zmieniona');
	await session.save();
	expect(api.saveDraft.mock.calls[0][0].draft.priceMode).toBe(QuotePriceMode.NET);
});

it('opens the check once the sheet was read, but lets the person go back', async () => {
	api.getImportResult.mockResolvedValue(sheet());
	await open('import');
	await expect.poll(() => go.mock.calls).toEqual([['review', false]]);
	session.enter({ stage: 'review', editing: false }, false);
	session.enter({ stage: 'import', editing: false }, false);
	await session.refresh();
	expect(go).toHaveBeenCalledOnce();
});

it('applies checked lines as gross prices and does not invent VAT', async () => {
	api.getImportResult.mockResolvedValue(
		sheet({ resultVersion: 22n, mapping: { priceMode: QuotePriceMode.NET } })
	);
	api.applyImport.mockResolvedValue({ quote: quote({ draftVersion: 2n }) });
	await open('review', true);
	await expect.poll(() => session.reviewing).toBe(true);
	session.lines[0].unitPrice = '21';
	session.linesChanged();
	expect(session.saveState).toBe('dirty');
	expect(await session.applyImport()).toBe(true);
	expect(api.applyImport).toHaveBeenCalledWith(
		expect.objectContaining({
			importId: 'import-1',
			resultVersion: 22n,
			expectedVersion: 1n,
			priceMode: QuotePriceMode.GROSS,
			reviewedLines: [
				expect.objectContaining({ unitPrice: '21', vatKind: QuoteVatKind.UNSPECIFIED, vatPercent: '' })
			]
		})
	);
	expect(session.saveState).toBe('clean');
});

it('saves checked lines before it goes back to the sheet', async () => {
	api.getImportResult.mockImplementation(async () => sheet({ applied: api.applyImport.mock.calls.length > 0 }));
	api.applyImport.mockResolvedValue({ quote: quote({ draftVersion: 2n }) });
	await open('review', true);
	await expect.poll(() => session.reviewing).toBe(true);
	session.lines[0].name = 'Kamera poprawiona';
	session.linesChanged();
	expect(await session.moveTo('import')).toBe(true);
	expect(api.applyImport.mock.calls[0][0].reviewedLines[0].name).toBe('Kamera poprawiona');
	expect(go).toHaveBeenLastCalledWith('import', false);
});

it('keeps rows of the sheet beside their lines', async () => {
	api.getImportResult.mockResolvedValue(
		sheet({
			lines: [
				{ sourceRow: 3 },
				{ sourceRow: 8, line: { name: 'Kamera' } },
				{ sourceRow: 9, line: { name: 'Uchwyt' } }
			]
		})
	);
	await open();
	await expect.poll(() => session.sourceRows).toEqual([8, 9]);
	session.removeLine(0);
	expect(session.lines.map(({ name }) => name)).toEqual(['Uchwyt']);
	expect(session.sourceRows).toEqual([9]);
});

it('repeats a mapping with the same key until the mapping changes', async () => {
	api.getImportResult.mockResolvedValue(sheet({ status: 'failed', lines: [] }));
	api.remapQuoteImport.mockRejectedValue(new ConnectError('unavailable', Code.Unavailable));
	await open('import');
	await expect.poll(() => session.imported?.status).toBe('failed');
	await session.remap();
	await session.remap();
	session.mapping.sheet = 'Arkusz1';
	session.forget('remap');
	await session.remap();
	const [first, second, third] = api.remapQuoteImport.mock.calls.map(([request]) => request.idempotencyKey);
	expect(second).toBe(first);
	expect(third).not.toBe(first);
});

it('does not send a sheet that is too large', async () => {
	await open('import');
	await session.upload(new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'duzy.xlsx'));
	expect(session.error).toBe('Plik może mieć najwyżej 5 MB.');
	expect(api.uploadQuoteXlsx).not.toHaveBeenCalled();
});

it('returns to the saved step before it saves another one', async () => {
	api.getQuote.mockResolvedValue({
		quote: quote({ workflow: { stage: 'agent', aiChoice: 'yes', version: 7n } })
	});
	await open('review', false, true);
	expect(go.mock.calls).toEqual([['agent']]);
	expect(api.saveQuoteWorkflow).not.toHaveBeenCalled();
	expect(api.generateQuoteText).not.toHaveBeenCalled();
});

it('saves details as a part of the review', async () => {
	await open('review');
	await expect.poll(() => api.saveQuoteWorkflow.mock.calls.length).toBe(1);
	expect(await session.moveTo('details')).toBe(true);
	expect(go).toHaveBeenLastCalledWith('details', false);
	expect(api.saveQuoteWorkflow).toHaveBeenCalledOnce();
});

it('asks for missing data before it goes on', async () => {
	api.getQuote.mockResolvedValue({ quote: quote({}, { client: '' }) });
	await open('details');
	await session.continueWith(true);
	expect(session.error).toBe('Uzupełnij nazwę wyceny, klienta i datę.');
	expect(session.attempted).toBe(true);
	expect(go).not.toHaveBeenCalled();
	expect(api.generateQuoteText).not.toHaveBeenCalled();
});

it('does not start paid work when the step was not saved', async () => {
	await open('details');
	await expect.poll(() => api.saveQuoteWorkflow.mock.calls.length).toBe(1);
	api.saveQuoteWorkflow.mockRejectedValue(new ConnectError('denied', Code.PermissionDenied));
	await session.continueWith(true);
	expect(session.error).not.toBe('');
	expect(api.generateQuoteText).not.toHaveBeenCalled();
	expect(go).not.toHaveBeenCalled();
});

it('learns a step saved without an answer and waits for another press', async () => {
	await open('details');
	await expect.poll(() => api.saveQuoteWorkflow.mock.calls.length).toBe(1);
	api.saveQuoteWorkflow.mockImplementationOnce(async () => {
		api.getQuote.mockResolvedValue({
			quote: quote({ workflow: { stage: 'agent', aiChoice: 'yes', version: 2n } })
		});
		throw new ConnectError('lost', Code.Unavailable);
	});
	api.generateQuoteText.mockResolvedValue({ operationId: 'op-1' });
	await session.continueWith(true);
	expect(api.generateQuoteText).not.toHaveBeenCalled();
	await session.continueWith(true);
	expect(api.generateQuoteText).toHaveBeenCalledOnce();
	expect(go).toHaveBeenLastCalledWith('agent', false);
});

it('repeats an unanswered start of the assistant with the same key', async () => {
	await open('agent');
	api.generateQuoteText.mockRejectedValueOnce(new ConnectError('lost', Code.Unavailable));
	api.generateQuoteText.mockResolvedValueOnce({ operationId: 'op-1' });
	await session.assistant.start();
	await session.assistant.start();
	const [first, second] = api.generateQuoteText.mock.calls.map(([request]) => request.idempotencyKey);
	expect(second).toBe(first);
});

it('prepares the PDF of a proposal without applying it, and refuses a stale one', async () => {
	api.getQuoteOperation.mockResolvedValue(
		operation({
			operationId: 'op-1',
			draftVersion: 1n,
			status: 'succeeded',
			proposedScopeSections: [{ heading: 'Kontrola dostępu', body: 'Zwora trzyma drzwi.' }]
		})
	);
	api.getQuotePdf.mockImplementation(async ({ proposalOperationId }) => {
		if (!proposalOperationId) throw missing();
		return pdf({ templateVersion: '5', proposalOperationId });
	});
	await open('agent');
	await expect.poll(() => session.document.proposal?.operationId).toBe('op-1');
	expect(session.assistant.stale).toBe(false);
	expect(session.draft?.scopeSections).toEqual([]);
	type('Zmiana po propozycji');
	await session.save();
	expect(session.assistant.stale).toBe(true);
	await session.assistant.apply();
	expect(api.applyQuoteText).not.toHaveBeenCalled();
});

it('applies a proposal and shows the document', async () => {
	api.getQuoteOperation.mockResolvedValue(
		operation({ operationId: 'op-1', draftVersion: 1n, status: 'succeeded', proposedScopeSections: [{ body: 'Opis' }] })
	);
	api.applyQuoteText.mockResolvedValue({
		quote: quote({ draftVersion: 2n }, { scopeSections: [{ heading: '', body: 'Opis' }] })
	});
	await open('agent');
	await expect.poll(() => session.assistant.proposal).toBeTruthy();
	await session.assistant.apply();
	expect(session.draft?.scopeSections[0].body).toBe('Opis');
	expect(session.assistant.proposal).toBeUndefined();
	expect(go).toHaveBeenLastCalledWith('preview', false);
});

it('offers no proposal when the assistant only answered', async () => {
	api.getQuoteOperation.mockResolvedValue(operation({ operationId: 'op-1', draftVersion: 1n, status: 'succeeded' }));
	await open('agent');
	await expect.poll(() => session.assistant.operation?.status).toBe('succeeded');
	expect(session.assistant.proposal).toBeUndefined();
});

it('joins streamed events and reads the final state', async () => {
	api.getQuoteOperation.mockResolvedValue(
		operation({ operationId: 'op-1', status: 'running', lastEventSequence: 1n, events: [{ sequence: 1n, text: 'Szukam' }] })
	);
	api.watchQuoteOperation.mockImplementation(async function* () {
		const done = operation({
			operationId: 'op-1',
			status: 'succeeded',
			events: [
				{ sequence: 1n, text: 'Szukam' },
				{ sequence: 2n, text: 'Czytam' }
			]
		});
		api.getQuoteOperation.mockResolvedValue(done);
		yield { operation: done };
	});
	await open('agent');
	await expect.poll(() => session.assistant.active).toBe(false);
	expect(session.assistant.operation?.events.map(({ text }) => text)).toEqual(['Szukam', 'Czytam']);
	expect(api.watchQuoteOperation.mock.calls[0][0].afterSequence).toBe(1n);
});

it('approves only the PDF that is on the screen', async () => {
	api.getQuotePdf.mockResolvedValue(pdf());
	api.approveQuote.mockResolvedValue({ quote: quote({ currentRevision: 1n, number: 'W/1' }) });
	await open('preview');
	await expect.poll(() => session.document.bytes).toBeTruthy();
	expect(session.document.current).toBe(false);
	await session.approve();
	expect(api.approveQuote).not.toHaveBeenCalled();

	session.document.shown(session.document.bytes!);
	expect(session.document.current).toBe(true);
	type('Zmiana');
	expect(session.document.current).toBe(false);
	await session.save();
	expect(session.document.current).toBe(false);

	api.getQuotePdf.mockResolvedValue(pdf({ draftVersion: 2n }));
	await session.document.show();
	session.document.shown(session.document.bytes!);
	expect(await session.approve()).toBe(true);
	expect(api.approveQuote.mock.calls[0][0].expectedVersion).toBe(2n);
	expect(go).toHaveBeenLastCalledWith('summary', false);
});

it('does not report an approval without the approved quote', async () => {
	api.getQuotePdf.mockResolvedValue(pdf());
	api.approveQuote.mockResolvedValue({});
	await open('preview');
	await expect.poll(() => session.document.bytes).toBeTruthy();
	session.document.shown(session.document.bytes!);
	expect(await session.approve()).toBe(false);
	expect(session.error).toBe('Nie otrzymano potwierdzenia zatwierdzenia wyceny.');
	expect(go).not.toHaveBeenCalledWith('summary', false);
});

it('orders one PDF and waits for it', async () => {
	let ordered = false;
	api.getQuotePdf.mockImplementation(async () => {
		if (!ordered) throw missing();
		return pdf(api.getQuotePdf.mock.calls.length > 2 ? {} : { status: 'queued', url: '' });
	});
	api.generateDraftPdf.mockImplementation(async () => void (ordered = true));
	await open('preview');
	await expect.poll(() => session.document.bytes, { timeout: 5000 }).toBeTruthy();
	expect(api.generateDraftPdf).toHaveBeenCalledOnce();
});

it('asks for a new address of the PDF without preparing another one', async () => {
	api.getQuotePdf.mockResolvedValue(pdf());
	vi.mocked(fetch).mockResolvedValueOnce(new Response('expired', { status: 403 }));
	await open('preview');
	await expect.poll(() => session.document.bytes).toBeTruthy();
	expect(fetch).toHaveBeenCalledTimes(2);
	expect(api.generateDraftPdf).not.toHaveBeenCalled();
});

it('refuses the PDF of another version', async () => {
	api.getQuotePdf.mockResolvedValue(pdf({ draftVersion: 9n }));
	await open('preview');
	await expect.poll(() => session.document.error).toBe('Otrzymano PDF innej wersji wyceny.');
	expect(session.document.bytes).toBeUndefined();
});

it('knows the PDF of each approved revision', async () => {
	api.getQuote.mockResolvedValue({ quote: quote({ currentRevision: 2n }) });
	api.listQuoteRevisions.mockResolvedValue({ revisions: [{ revision: 2n }, { revision: 1n }] });
	api.getQuotePdf.mockImplementation(async ({ revision }) =>
		pdf({ revision, draftVersion: 0n, status: revision === 2n ? 'failed' : 'succeeded' })
	);
	await open('summary');
	await expect.poll(() => session.document.revisionPdfs['2']?.status).toBe('failed');
	expect(session.document.revisionPdfs['1']?.status).toBe('succeeded');
	expect(session.document.ready).toBe(false);
});

it('only shows an old quote', async () => {
	api.getQuote.mockResolvedValue({ quote: quote({ currentRevision: 1n }, { documentSchemaVersion: 0 }) });
	api.getQuotePreview.mockResolvedValue({ html: '<p>Stara wycena</p>' });
	await open();
	await expect.poll(() => session.document.html).toContain('Stara wycena');
	expect(session.old).toBe(true);
	expect(api.getQuotePreview).toHaveBeenCalledWith({ quoteId: 'quote-1', revision: 1n });
	expect(api.saveQuoteWorkflow).not.toHaveBeenCalled();
	expect(api.generateDraftPdf).not.toHaveBeenCalled();
});

it('shows only the last opened revision of an old quote', async () => {
	let finish!: () => void;
	api.getQuote.mockResolvedValue({ quote: quote({ currentRevision: 1n }, { documentSchemaVersion: 0 }) });
	api.getQuotePreview.mockImplementation(({ revision }) =>
		revision === 1n
			? new Promise((resolve) => (finish = () => resolve({ html: 'Pierwsza' })))
			: Promise.resolve({ html: 'Szkic' })
	);
	await open();
	await expect.poll(() => api.getQuotePreview.mock.calls.length).toBe(1);
	await session.document.show(0n);
	finish();
	await new Promise((resolve) => setTimeout(resolve, 0));
	expect(session.document.html).toBe('Szkic');
});

it('does not change a quote from the archive', async () => {
	api.getQuote.mockResolvedValue({ quote: quote({ archived: true }) });
	await open('review');
	await expect.poll(() => session.document.error).toContain('Przywróć wycenę');
	expect(api.saveQuoteWorkflow).not.toHaveBeenCalled();
	expect(api.generateDraftPdf).not.toHaveBeenCalled();
});

it('tells why the quote did not open and can try again', async () => {
	const denied = new ConnectError('denied', Code.PermissionDenied);
	api.getQuote.mockRejectedValueOnce(denied);
	await open();
	expect(session.failure).toBe(denied);
	await session.start();
	expect(session.failure).toBeUndefined();
	expect(session.quote?.id).toBe('quote-1');
});
