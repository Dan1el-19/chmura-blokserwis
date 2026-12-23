import { infiniteQueryOptions, type InfiniteData, type QueryClient } from '@tanstack/svelte-query';
import { getQuoteClient } from '#lib/api.js';
import type { ListQuotesResponse, Quote } from '#lib/gen/unisource/v2/quotes_pb.js';
import type { Account } from '../auth/session.svelte.js';
import { keys } from './keys.js';

const PAGE_SIZE = 20;
const day = new Intl.DateTimeFormat('pl-PL', { day: 'numeric', month: 'short' });
const dayWithYear = new Intl.DateTimeFormat('pl-PL', { day: 'numeric', month: 'short', year: 'numeric' });
const fullDay = new Intl.DateTimeFormat('pl-PL', { day: 'numeric', month: 'long', year: 'numeric' });

/** A quote changed between two pages can come twice. */
function flatten(data: InfiniteData<ListQuotesResponse, number>): Quote[] {
	const quotes = data.pages.flatMap((page) => page.quotes);
	return [...new Map(quotes.toReversed().map((quote) => [quote.id, quote])).values()].toReversed();
}

/** Quotes, the last changed first. The server does not say how many there are, so a short page is the last one. */
export function quotesOptions(account: Account, archived: boolean) {
	return infiniteQueryOptions({
		queryKey: keys.quotes(account, archived),
		queryFn: ({ pageParam, signal }) =>
			getQuoteClient().listQuotes({ archived, pageSize: PAGE_SIZE, pageOffset: pageParam }, { signal }),
		initialPageParam: 0,
		getNextPageParam: (page, _pages, offset) =>
			page.quotes.length === PAGE_SIZE ? offset + PAGE_SIZE : undefined,
		select: flatten
	});
}

/** The title of a quote from the lists loaded before. */
export function knownTitle(client: QueryClient, account: Account, id: string): string | undefined {
	for (const [, data] of client.getQueriesData<InfiniteData<ListQuotesResponse, number>>({ queryKey: keys.allQuotes(account) }))
		for (const page of data?.pages ?? [])
			for (const quote of page.quotes) if (quote.id === id) return quote.draft?.title.trim() || undefined;
	return undefined;
}

/** A day written as `2026-12-22` has no time zone, so it is read as it stands. */
function parse(date: string): Date | undefined {
	const parts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date)?.slice(1).map(Number);
	return parts && new Date(parts[0], parts[1] - 1, parts[2]);
}

export function shortDay(date: string, now: Date): string {
	const value = parse(date);
	return value ? (value.getFullYear() === now.getFullYear() ? day : dayWithYear).format(value) : '';
}

/** The day of a moment written with its time zone. */
export function dayOf(moment: string): string {
	const value = new Date(moment);
	return Number.isNaN(value.getTime()) ? '' : fullDay.format(value);
}

export function longDay(date: string): string {
	const value = parse(date);
	return value ? fullDay.format(value) : '';
}
