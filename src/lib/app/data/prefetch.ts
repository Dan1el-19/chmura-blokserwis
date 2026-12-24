import type { QueryClient } from '@tanstack/svelte-query';
import type { Space } from '#lib/gen/unisourcecfl/catalog/v1/catalog_pb.js';
import type { Account } from '../auth/session.svelte.js';
import { SortChoice } from '../files/sort.svelte.js';
import { currentView, QUOTES, SETTINGS, showsAdmin, showsFiles, TRASH, trashView } from '../paths.js';
import { entriesOptions, pathOptions, spaceIdOf } from './catalog.js';
import { keys } from './keys.js';
import { quotesOptions } from './quotes.js';
import { limitsOptions } from './settings.js';
import { sharesOptions } from './shares.js';
import { trashOptions } from './trash.js';

/** A pointer that only passes over a link asks for nothing. */
const AIM_MS = 60;

/** Loads what a link leads to when the person aims at it. Fresh data is not asked for again; failures wait for the page. */
export class Prefetch {
	#client: QueryClient;
	#account: Account;
	#link: Element | null = null;
	#timer: ReturnType<typeof setTimeout> | undefined;

	constructor(client: QueryClient, account: Account) {
		this.#client = client;
		this.#account = account;
	}

	aim(target: EventTarget | null): void {
		const link = target instanceof Element ? target.closest<HTMLAnchorElement>('a[href]') : null;
		if (link === this.#link) return;
		this.cancel();
		this.#link = link;
		if (link) this.#timer = setTimeout(() => this.load(new URL(link.href)), AIM_MS);
	}

	cancel(): void {
		clearTimeout(this.#timer);
		this.#link = null;
	}

	load(url: URL): void {
		if (url.origin !== location.origin) return;
		const client = this.#client;
		const account = this.#account;
		const { pathname, searchParams } = url;

		if (pathname === QUOTES) {
			void client.prefetchInfiniteQuery(quotesOptions(account, searchParams.get('archiwum') === '1'));
			return;
		}
		if (pathname === SETTINGS || showsAdmin(pathname)) {
			void client.prefetchQuery(limitsOptions(account));
			return;
		}
		const files = showsFiles(pathname);
		if (!files && pathname !== TRASH) return;

		const spaces = client.getQueryData<Space[]>(keys.spaces(account));
		const spaceId = spaceIdOf(spaces, files ? currentView(pathname) : trashView(url));
		if (spaceId === undefined) return;
		if (!files) {
			void client.prefetchInfiniteQuery(trashOptions(account, spaceId));
			return;
		}
		const folderId = searchParams.get('folder') ?? '';
		const { by: sortBy, direction, fileType } = new SortChoice(account.userId, spaceId).value;
		void client.prefetchInfiniteQuery(entriesOptions(account, { spaceId, folderId, sortBy, direction, fileType }));
		void client.prefetchQuery(pathOptions(account, spaceId, folderId));
		void client.prefetchQuery(sharesOptions(account, spaceId));
	}
}
