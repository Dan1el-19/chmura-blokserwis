import { error, invalid } from '@sveltejs/kit';
import { command, form, getRequestEvent, query } from '$app/server';
import { readFolder, readLimitReached, readShare, recordVisit, unlockShare, type Visitor } from '#lib/server/share-api.js';
import { shareGrantCookieName } from '#lib/server/share-proxy.js';

function visitor(address: string): Visitor {
	const { cookies, fetch } = getRequestEvent();
	return { address, grant: cookies.get(shareGrantCookieName(address)), fetch };
}

/** Anyone can call these functions with anything. */
function assertTexts(input: Record<string, unknown>): void {
	for (const value of Object.values(input))
		if (value !== undefined && (typeof value !== 'string' || value.length > 2000)) error(400);
}

export const getShare = query('unchecked', ({ address, file }: { address: string; file?: string }) => {
	assertTexts({ address, file });
	return readShare(visitor(address), file);
});

export const getFolder = query(
	'unchecked',
	({ address, folder, after }: { address: string; folder?: string; after?: string }) => {
		assertTexts({ address, folder, after });
		return readFolder(visitor(address), folder, after);
	}
);

const REFUSALS = {
	wrong: 'Hasło jest nieprawidłowe.',
	wait: 'Za dużo prób. Spróbuj ponownie za minutę.',
	failed: 'Nie udało się otworzyć linku. Spróbuj ponownie.'
};

/** The page never gets the password back: SvelteKit leaves out fields that start with `_`. */
export const unlock = form(
	'unchecked',
	async ({ address, _password }: { address: string; _password: string }, issue) => {
		assertTexts({ address, _password });
		const access = await unlockShare(visitor(address), _password);
		if (typeof access === 'string') invalid(issue._password(REFUSALS[access]));
		if (!access.grant || !access.expiresAt) return;
		getRequestEvent().cookies.set(shareGrantCookieName(address), access.grant, {
			path: '/',
			httpOnly: true,
			secure: true,
			sameSite: 'lax',
			maxAge: Math.max(0, Math.floor((new Date(access.expiresAt).getTime() - Date.now()) / 1000))
		});
	}
);

/** A command, because the answer changes with every download and must never come from memory. */
export const isUsedUp = command('unchecked', ({ address }: { address: string }) => {
	assertTexts({ address });
	return readLimitReached(visitor(address));
});

/** The browser reports the visit, so previews made by messengers do not count. */
export const visit = command('unchecked', ({ address, viewId }: { address: string; viewId: string }) => {
	assertTexts({ address, viewId });
	return recordVisit(visitor(address), viewId);
});
