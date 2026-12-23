import { ease, fade, time } from './motion.js';

/**
 * Lists that have been on the screen. In the frame in which another list comes, TanStack Query still gives
 * the rows of the last one for a moment, and nobody should see them go.
 */
const settled = new WeakSet<Element>();

/** For a row that comes to a list or goes away from it. The rows of a new list do not come one by one. */
export function rowFade(node: Element): ReturnType<typeof fade> {
	const run = fade(node);
	return (options) => (settled.has(node.closest('table, ul')!) ? run(options) : { duration: 0 });
}

/**
 * For a table or a list: when a row goes away or comes, the rows below slide to their new places instead of jumping.
 * Only rows on the screen move. The rows themselves fade with a transition of their own.
 */
export function slideRows(list: HTMLElement) {
	const rows = () => list.querySelectorAll<HTMLElement>('tr, li');
	const measure = () => new Map([...rows()].map((row) => [row, row.offsetTop]));
	let places = measure();
	const running = new WeakMap<HTMLElement, Animation>();
	const frame = requestAnimationFrame(() => settled.add(list));

	function slide(before: Map<HTMLElement, number>) {
		const duration = time('base');
		if (!duration) return;
		const top = list.getBoundingClientRect().top - list.offsetTop;
		const moves = [...places].flatMap(([row, place]) => {
			const old = before.get(row);
			if (old === undefined || old === place) return [];
			// A row still on its way goes on from where it is.
			const from = old - place + (running.has(row) ? new DOMMatrix(getComputedStyle(row).transform).m42 : 0);
			const seen = [place, place + from].some((y) => top + y < innerHeight && top + y + row.offsetHeight > 0);
			return seen ? [{ row, from }] : [];
		});
		for (const { row, from } of moves) {
			running.get(row)?.cancel();
			const animation = row.animate([{ transform: `translateY(${from}px)` }, { transform: 'none' }], { duration, easing: ease() });
			running.set(row, animation);
			animation.onfinish = () => running.delete(row);
		}
	}

	// It runs after the change and before the next frame, so nobody sees the jump.
	const changes = new MutationObserver((records) => {
		// Icons and buttons inside the rows change too.
		if (!records.some(({ target }) => target === list || target.parentNode === list)) return;
		const before = places;
		places = measure();
		if (settled.has(list)) slide(before);
	});
	changes.observe(list, { childList: true, subtree: true });
	const size = new ResizeObserver(() => (places = measure()));
	size.observe(list);
	return () => {
		cancelAnimationFrame(frame);
		changes.disconnect();
		size.disconnect();
	};
}
