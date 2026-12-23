import { Code, ConnectError } from '@connectrpc/connect';
import type { QuoteDraft } from '#lib/gen/unisource/v2/quotes_pb.js';

/** Whether the server would take these lines. */
export function complete(lines: { name: string; quantity: string; unitPrice: string }[]): boolean {
	return lines.every(({ name, quantity, unitPrice }) => name.trim() && quoteLineGrosze(quantity, unitPrice) !== null);
}

function quoteLineGrosze(quantity: string, unitPrice: string): bigint | null {
	function parse(value: string): { amount: bigint; scale: bigint } | null {
		const match = /^([0-9]{1,12})(?:[.,]([0-9]{1,8}))?$/.exec(value);
		if (!match) return null;
		const fraction = match[2] ?? '';
		return { amount: BigInt(match[1] + fraction), scale: 10n ** BigInt(fraction.length) };
	}
	const count = parse(quantity);
	const price = parse(unitPrice);
	if (!count || count.amount === 0n || !price) return null;
	const divisor = count.scale * price.scale;
	return (count.amount * price.amount * 100n + divisor / 2n) / divisor;
}

function formatGrosze(value: bigint): string {
	const whole = (value / 100n).toLocaleString('en-US').replaceAll(',', '\u00a0');
	return `${whole},${String(value % 100n).padStart(2, '0')} zł`;
}

export function formatQuoteLineValue(quantity: string, unitPrice: string): string {
	const value = quoteLineGrosze(quantity, unitPrice);
	return value === null ? '—' : formatGrosze(value);
}

/** A price as written, with every digit, but easier to read. */
export function formatQuotePrice(price: string): string {
	return /[.,]\d{3,}$/.test(price) ? `${price} zł` : formatQuoteLineValue('1', price);
}

export function formatQuoteTotal(lines: { quantity: string; unitPrice: string }[]): string {
	let total = 0n;
	for (const line of lines) {
		const value = quoteLineGrosze(line.quantity, line.unitPrice);
		if (value === null) return '—';
		total += value;
	}
	return formatGrosze(total);
}

/** Everything typed in a quote as plain text, to copy it by hand. */
export function draftText(draft: Pick<QuoteDraft, 'title' | 'client' | 'documentDate' | 'lines' | 'scopeSections'>): string {
	const lines = draft.lines.map(({ name, quantity, unitPrice, description }) =>
		[`${name}: ${quantity} × ${unitPrice} zł`, description].filter(Boolean).join('\n')
	);
	const sections = draft.scopeSections.map(({ heading, body }) => `${heading}\n${body}`);
	return [[draft.title, draft.client, draft.documentDate].join('\n'), lines.join('\n'), ...sections]
		.filter((part) => part.trim())
		.join('\n\n');
}

/** What the server refuses, in words for the person who can put it right. */
const REFUSALS: Record<string, string> = {
	'invalid line name': 'Uzupełnij nazwę każdej pozycji.',
	'invalid quantity': 'Ilość każdej pozycji musi być liczbą większą od zera.',
	'invalid unit price': 'Uzupełnij cenę każdej pozycji, na przykład 12,50.',
	'invalid document date': 'Popraw datę dokumentu.',
	'invalid draft or draft size': 'Nazwa albo klient mają za długi tekst.',
	'invalid line description': 'Opis pozycji jest za długi.',
	'invalid document section': 'Jedna z części opisu jest za długa.',
	'document text too large': 'Opis rozwiązania jest za długi.',
	'complete or remove each scope section': 'Uzupełnij albo usuń puste części opisu.',
	'publication requires a title, client and lines': 'Uzupełnij nazwę wyceny, klienta i pozycje.',
	'publication requires a date and issuer details': 'Uzupełnij datę dokumentu.',
	'invalid import mapping': 'Popraw numery wierszy i kolumn.',
	'import is already in progress': 'Poprzedni arkusz jest jeszcze odczytywany.',
	'generation requires lines and no active generation': 'Asystent już pracuje albo wycena nie ma pozycji.',
	'quote AI is disabled': 'Asystent jest wyłączony.',
	'PDF export is disabled': 'Tworzenie PDF jest wyłączone.',
	'XLSX import is disabled': 'Import arkuszy jest wyłączony.',
	'quote not found': 'Nie znaleziono tej wyceny.',
	'invalid quote ID': 'Nie znaleziono tej wyceny.'
};

export function quoteError(error: unknown): string {
	if (error instanceof ConnectError) {
		switch (error.code) {
			case Code.PermissionDenied: return 'Do wycen potrzebna jest inna organizacja.';
			case Code.Aborted: return 'Ta wycena zmieniła się w innym oknie. Twoje zmiany zostają w polach.';
			case Code.Unavailable: return 'Usługa wycen chwilowo nie odpowiada. Spróbuj ponownie.';
			default: return REFUSALS[error.rawMessage] ?? 'Nie udało się wykonać operacji. Spróbuj ponownie.';
		}
	}
	return error instanceof Error ? error.message : 'Operacja nie powiodła się.';
}

export function isMissing(error: unknown): boolean {
	return error instanceof ConnectError && error.code === Code.NotFound;
}

/** The answer, or nothing when the server has none yet. */
export async function optional<T>(call: Promise<T>): Promise<T | undefined> {
	try {
		return await call;
	} catch (reason) {
		if (!isMissing(reason)) throw reason;
	}
}

export function isPending(status: string | undefined): boolean {
	return status === 'queued' || status === 'running';
}

export function shouldPollQuote(statuses: Array<string | undefined>, statusReadFailed: boolean): boolean {
	return statusReadFailed || statuses.some(isPending);
}
