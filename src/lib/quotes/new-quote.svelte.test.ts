import { beforeEach, expect, it, vi } from 'vitest';
import { NewQuote } from './new-quote.svelte.js';

const api = vi.hoisted(() => ({ createQuote: vi.fn() }));
vi.mock('#lib/api.js', () => ({ getQuoteClient: () => api }));

beforeEach(() => {
	vi.resetAllMocks();
});

it('repeats an unanswered start with the same key, and a new quote has its own', async () => {
	api.createQuote.mockRejectedValueOnce(new Error('Brak połączenia')).mockResolvedValue({ quote: { id: 'q1' } });
	const quote = new NewQuote();
	expect(await quote.create()).toBeUndefined();
	expect(quote.error).toBe('Brak połączenia');
	expect(await quote.create()).toBe('q1');
	await new NewQuote().create();
	const [first, second, other] = api.createQuote.mock.calls.map(([request]) => request.idempotencyKey);
	expect(second).toBe(first);
	expect(other).not.toBe(first);
});

it.each([
	[new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'duzy.xlsx'), 'Plik może mieć najwyżej 5 MB.'],
	[new File(['a'], 'cennik.pdf'), 'Wybierz plik XLSX.']
])('makes no draft for a wrong file', async (file, problem) => {
	const quote = new NewQuote();
	expect(await quote.create(file)).toBeUndefined();
	expect(quote.error).toBe(problem);
	expect(api.createQuote).not.toHaveBeenCalled();
});
