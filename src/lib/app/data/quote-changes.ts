import { Code, ConnectError } from '@connectrpc/connect';
import type { QueryClient } from '@tanstack/svelte-query';
import { getQuoteClient } from '#lib/api.js';
import type { Quote } from '#lib/gen/unisource/v2/quotes_pb.js';
import { isMissing, quoteError } from '#lib/quotes/ui.js';
import type { Account } from '../auth/session.svelte.js';
import { counted } from '../ui/plural.js';
import type { Toasts } from '../ui/toast.svelte.js';
import { keys } from './keys.js';

const howMany = (count: number) => counted(count, 'wycenę', 'wyceny', 'wycen');

/** Changes made on the list of quotes. The server takes one quote at a time. */
export class QuoteChanges {
	#client: QueryClient;
	#account: Account;
	#toasts: Toasts;
	/** Quotes waiting for the server, so a second click does nothing. */
	#busy = new Set<string>();

	constructor(client: QueryClient, account: Account, toasts: Toasts) {
		this.#client = client;
		this.#account = account;
		this.#toasts = toasts;
	}

	async setArchived(quotes: Quote[], archived: boolean): Promise<void> {
		const done = await this.#each(quotes, async ({ id, draftVersion }) => {
			const request = { quoteId: id, expectedVersion: draftVersion, idempotencyKey: crypto.randomUUID() };
			const { quote } = archived ? await getQuoteClient().archiveQuote(request) : await getQuoteClient().restoreQuote(request);
			return quote;
		});
		if (!done.length) return;
		const text = done.length === 1
			? archived ? 'Przeniesiono do archiwum' : 'Przywrócono wycenę'
			: `${archived ? 'Do archiwum' : 'Przywrócono'}: ${howMany(done.length)}`;
		this.#toasts.show(text, () => void this.setArchived(done, !archived));
	}

	async remove(quotes: Quote[]): Promise<void> {
		const done = await this.#each(quotes, async (quote) => {
			try {
				await getQuoteClient().deleteQuote({ quoteId: quote.id, expectedVersion: quote.draftVersion });
			} catch (reason) {
				// Someone else was first.
				if (!isMissing(reason)) throw reason;
			}
			return quote;
		});
		if (done.length) this.#toasts.show(`Usunięto ${howMany(done.length)}`);
	}

	/** Returns what succeeded. The first failure is shown instead of the success, and the list tells the rest. */
	async #each(quotes: Quote[], run: (quote: Quote) => Promise<Quote | undefined>): Promise<Quote[]> {
		const free = quotes.filter(({ id }) => !this.#busy.has(id));
		for (const { id } of free) this.#busy.add(id);
		try {
			const results = await Promise.allSettled(free.map(run));
			await this.#client.invalidateQueries({ queryKey: keys.allQuotes(this.#account) });
			const failed = results.filter((result) => result.status === 'rejected');
			if (failed.length) {
				const reason = failed[0].reason;
				const why = reason instanceof ConnectError && reason.code === Code.Aborted
					? 'Wycena zmieniła się w międzyczasie. Spróbuj ponownie.'
					: quoteError(reason);
				this.#toasts.show(free.length > 1 ? `Nie udało się: ${howMany(failed.length)}. ${why}` : why);
				return [];
			}
			return results.flatMap((result) => (result.status === 'fulfilled' && result.value ? [result.value] : []));
		} finally {
			for (const { id } of free) this.#busy.delete(id);
		}
	}
}
