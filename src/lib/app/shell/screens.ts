import { createContext } from 'svelte';
import { ease, time } from '../ui/motion.js';

/**
 * Where a screen lies: the view first, then what is open in it, from the top down.
 * `step` orders screens that stand side by side at one place, like the steps of a quote.
 */
export type Place = { path: string[]; step?: number };
export type Way = 'in' | 'out' | 'across';

const isInside = (outer: string[], inner: string[]) =>
	outer.length < inner.length && outer.every((part, index) => part === inner[index]);

/** Which way leads from one screen to the next; nothing when it is still the same one. */
export function wayBetween(from: Place, to: Place): Way | undefined {
	// The folders in between are not known at once, so the last part says whether it is the same place.
	if (from.path[0] === to.path[0] && from.path.at(-1) === to.path.at(-1)) {
		if (from.step === to.step) return undefined;
		return (from.step ?? 0) < (to.step ?? 0) ? 'in' : 'out';
	}
	if (isInside(from.path, to.path)) return 'in';
	if (isInside(to.path, from.path)) return 'out';
	return 'across';
}

/** How far to the side the content starts, in pixels. */
const FROM = { in: 24, out: -24, across: 0 };
/** After a swipe back the browser has already moved the page; what comes within this time needs no motion. */
const SWIPED_MS = 1000;

/**
 * Moves the content of a new screen in from the side it lies on. The page changes at once and works at once:
 * only what is already on the screen moves, and nothing waits for the end.
 */
export class Screens {
	#last?: Place;
	/** A skeleton has already taken the place of the content. */
	#waited = false;
	#swiped = -Infinity;

	/** The browser moves the page by itself on some swipes. */
	onpopstate = (event: PopStateEvent): void => {
		if (event.hasUAVisualTransition) this.#swiped = performance.now();
	};

	/** For the skeleton, which stands still, so that rows do not jump when they come. */
	wait(place: Place) {
		return () => {
			this.#last = place;
			this.#waited = true;
		};
	}

	/** For the element that holds the content. */
	show(place: Place) {
		return (content: HTMLElement) => {
			const way = this.#last && wayBetween(this.#last, place);
			const waited = this.#waited;
			this.#last = place;
			this.#waited = false;
			if ((!way && !waited) || performance.now() - this.#swiped < SWIPED_MS) return;
			for (const running of content.getAnimations()) running.cancel();
			content.animate(
				[{ opacity: 0, transform: `translateX(${way ? FROM[way] : 0}px)` }, { opacity: 1, transform: 'none' }],
				{ duration: time('base'), easing: ease() }
			);
		};
	}
}

export const [getScreens, setScreens] = createContext<Screens>();
