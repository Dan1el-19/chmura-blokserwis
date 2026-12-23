import { goto } from '$app/navigation';
import { page } from '$app/state';

/** The enlarged view has its own history entry, so Back closes it. */
export function openZoom(): void {
	// eslint-disable-next-line svelte/no-navigation-without-resolve -- the current address, already resolved
	void goto((page.shallow?.url ?? page.url).href, { shallow: true, reset: false, state: { ...page.state, zoom: true } });
}

export function closeZoom(): void {
	if (page.state.zoom) history.back();
}
