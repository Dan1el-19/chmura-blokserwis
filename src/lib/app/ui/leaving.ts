import { getContext, setContext } from 'svelte';

/** What `Leaving.svelte` tells the window inside it. */
export type Leaving = {
	/** Turns false when the window should go away. */
	readonly open: boolean;
	/** Another window has just stood here, so this one takes its place without coming in again. */
	readonly swapped: boolean;
	/** The window has come. */
	came: () => void;
	/** The window is gone from the screen. */
	left: () => void;
};

const key = Symbol('leaving');

export const setLeaving = (leaving: Leaving) => setContext(key, leaving);
/** Missing around a window that is always in the page and only opens and closes. */
export const getLeaving = () => getContext<Leaving | undefined>(key);
