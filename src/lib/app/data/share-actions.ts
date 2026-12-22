import { create } from '@bufbuild/protobuf';
import { FieldMaskSchema, timestampFromDate } from '@bufbuild/protobuf/wkt';
import { Code, ConnectError } from '@connectrpc/connect';
import type { QueryClient } from '@tanstack/svelte-query';
import { createContext } from 'svelte';
import { shareLinks } from '#lib/api.js';
import {
	CreateShareRequestSchema,
	DeleteShareRequestSchema,
	UpdateShareRequestSchema,
	type Entry,
	type ShareLink
} from '#lib/gen/unisourcecfl/catalog/v1/catalog_pb.js';
import type { Account } from '../auth/session.svelte.js';
import { addressFrom, randomPart } from '../share/address.js';
import type { LinkChanges } from '../share/draft.js';
import { isOutdated, lostConnection, sendTwice } from './batches.js';
import { keys } from './keys.js';
import { sharesOptions, type EntryLink } from './shares.js';

type Options = Omit<LinkChanges, 'paused'>;

/** Changes to links. Each method fails with the server's error. */
export class ShareActions {
	#client: QueryClient;
	#account: Account;
	/** The last attempt with an unknown result; the same link asked for again must not become a second one. */
	#unfinished: { payload: string; requestId: string; slug: string } | undefined;

	constructor(client: QueryClient, account: Account) {
		this.#client = client;
		this.#account = account;
	}

	async create(entry: Entry, { slug, password, maxDownloads, expiresAt }: Options): Promise<ShareLink> {
		const payload = JSON.stringify([entry.id, slug, password, maxDownloads?.toString(), expiresAt?.getTime()]);
		if (this.#unfinished?.payload !== payload)
			this.#unfinished = {
				payload,
				requestId: crypto.randomUUID(),
				slug: slug ?? addressFrom(entry.name, randomPart())
			};
		const attempt = this.#unfinished;
		const request = create(CreateShareRequestSchema, {
			spaceId: entry.spaceId,
			entryId: entry.id,
			requestId: attempt.requestId,
			slug: attempt.slug,
			password: password || undefined,
			maxDownloads: maxDownloads ?? undefined,
			expiresAt: expiresAt ? timestampFromDate(expiresAt) : undefined
		});
		try {
			const { share } = await sendTwice(() => shareLinks.createShare(request));
			if (!share) throw new Error('Nie udało się utworzyć linku.');
			this.#unfinished = undefined;
			await this.#write(entry.spaceId, (links) => [
				{ entryId: entry.id, link: share },
				...links.filter(({ link }) => link.id !== share.id)
			]);
			return share;
		} catch (error) {
			if (!lostConnection(error)) this.#unfinished = undefined;
			if (isOutdated(error)) this.refresh(entry.spaceId);
			throw error;
		}
	}

	async update(spaceId: string, link: ShareLink, changes: LinkChanges): Promise<ShareLink> {
		const { slug, password, maxDownloads, expiresAt, paused } = changes;
		const paths = [
			slug !== undefined && 'slug',
			password !== undefined && 'password',
			maxDownloads !== undefined && 'max_downloads',
			expiresAt !== undefined && 'expires_at',
			paused !== undefined && 'paused'
		].filter((path) => path !== false);
		const { share } = await shareLinks.updateShare(
			create(UpdateShareRequestSchema, {
				spaceId,
				shareId: link.id,
				expectedRevision: link.revision,
				updateMask: create(FieldMaskSchema, { paths }),
				slug,
				password,
				// Zero and a missing date take the limit and the date away.
				maxDownloads: maxDownloads === null ? 0n : maxDownloads,
				expiresAt: expiresAt ? timestampFromDate(expiresAt) : undefined,
				paused
			})
		);
		if (!share) throw new Error('Nie udało się zapisać linku.');
		await this.#write(spaceId, (links) =>
			links.map((item) => (item.link.id === share.id ? { ...item, link: share } : item))
		);
		return share;
	}

	async remove(spaceId: string, links: ShareLink[]): Promise<void> {
		for (const link of links) {
			try {
				await shareLinks.deleteShare(
					create(DeleteShareRequestSchema, { spaceId, shareId: link.id, expectedRevision: link.revision })
				);
			} catch (error) {
				// Someone else has already removed it.
				if (!(error instanceof ConnectError && error.code === Code.NotFound)) {
					if (isOutdated(error)) this.refresh(spaceId);
					throw error;
				}
			}
			await this.#write(spaceId, (items) => items.filter((item) => item.link.id !== link.id));
		}
	}

	/** The link the way the server has it now, or nothing when it is gone. */
	async reload(spaceId: string, link: ShareLink): Promise<ShareLink | undefined> {
		const links = await this.#client.fetchQuery({
			queryKey: keys.shares(this.#account, spaceId),
			queryFn: sharesOptions(this.#account, spaceId).queryFn,
			staleTime: 0
		});
		return links.find((item) => item.link.id === link.id)?.link;
	}

	refresh(spaceId: string): void {
		void this.#client.invalidateQueries({ queryKey: keys.shares(this.#account, spaceId) });
	}

	/** An answer asked for before the change must not undo it. */
	async #write(spaceId: string, change: (links: EntryLink[]) => EntryLink[]): Promise<void> {
		const queryKey = keys.shares(this.#account, spaceId);
		await this.#client.cancelQueries({ queryKey });
		this.#client.setQueryData<EntryLink[]>(queryKey, (links) => links && change(links));
		// A cancelled first load has to start again.
		if (this.#client.getQueryData(queryKey) === undefined) this.refresh(spaceId);
	}
}

export const [getShareActions, setShareActions] = createContext<ShareActions>();
