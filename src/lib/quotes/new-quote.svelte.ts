import { getQuoteClient } from '#lib/api.js';
import { QuotePriceMode } from '#lib/gen/unisource/v2/quotes_pb.js';
import { quoteError } from './ui.js';

const MAX_SHEET_BYTES = 5 * 1024 * 1024;

/** Why the file cannot be read as a sheet with lines. */
export function sheetProblem(file: File): string | undefined {
	if (file.size > MAX_SHEET_BYTES) return 'Plik może mieć najwyżej 5 MB.';
	if (!file.name.toLowerCase().endsWith('.xlsx')) return 'Wybierz plik XLSX.';
}

/** Makes a draft, but only once the person chose how to begin. */
export class NewQuote {
	creating = $state(false);
	error = $state('');

	/** Kept after a failure: the draft may exist although the answer got lost. */
	#key = crypto.randomUUID();

	/** The id of the new draft. */
	async create(sheet?: File): Promise<string | undefined> {
		if (this.creating) return;
		this.error = (sheet && sheetProblem(sheet)) ?? '';
		if (this.error) return;
		this.creating = true;
		try {
			const { quote } = await getQuoteClient().createQuote({
				idempotencyKey: this.#key,
				draft: { title: 'Nowa wycena', priceMode: QuotePriceMode.GROSS, documentSchemaVersion: 2 }
			});
			if (!quote) throw new Error('Nie otrzymano numeru nowego szkicu.');
			return quote.id;
		} catch (reason) {
			this.error = quoteError(reason);
		} finally {
			this.creating = false;
		}
	}
}
