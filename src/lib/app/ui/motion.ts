import { cubicOut } from 'svelte/easing';
import type { TransitionConfig } from 'svelte/transition';
import { desk } from './desk.js';

type Time = 'quick' | 'base' | 'slow';

const token = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

/** The curve of what CSS and `Element.animate` move. */
export const ease = () => token('--ease') || 'ease-out';

/** Milliseconds from `app.css`, the only place with times. It gives 0 when the system asks for less motion. */
export function time(name: Time): number {
	const value = token(`--t-${name}`);
	return (parseFloat(value) || 0) * (value.endsWith('ms') ? 1 : 1000);
}

/**
 * A spring as an easing, with the damping of the drop in `droplet.svelte.ts`: quick at once, a little too far, back.
 * `swing` is how many radians fit in the whole time; at 10 the rest is too small to see.
 */
export function spring(t: number, damping = 0.7, swing = 10): number {
	if (t >= 1) return 1;
	const wave = Math.sqrt(1 - damping ** 2);
	const angle = swing * wave * t;
	return 1 - Math.exp(-damping * swing * t) * (Math.cos(angle) + (damping / wave) * Math.sin(angle));
}

type Css = NonNullable<TransitionConfig['css']>;
/** Svelte asks for the times anew for each direction. */
type Run = (options?: { direction: 'in' | 'out' }) => TransitionConfig;

/** Coming in takes its time, going away is quick. Turned back halfway, both go on from where the element is. */
function transition(node: Element, css: Css, coming: Time, easing: (t: number) => number): Run {
	return ({ direction } = { direction: 'in' }) => {
		// Glass that moves would be blurred again in every frame; see `glass` in app.css.
		node.setAttribute('data-moving', '');
		node.addEventListener('introend', () => node.removeAttribute('data-moving'), { once: true });
		return direction === 'in' ? { duration: time(coming), easing, css } : { duration: time('quick'), easing: cubicOut, css };
	};
}

type Swap = {
	/** Takes the place of another window at once, with nothing coming in again. */
	swapped?: boolean;
};
const atOnce = (run: Run, { swapped }: Swap): Run =>
	(options) => ({ ...run(options), ...(swapped && options?.direction === 'in' && { duration: 0 }) });

export const fade = (node: Element, swap: Swap = {}): Run =>
	atOnce(transition(node, (t) => `opacity: ${t}`, 'base', cubicOut), swap);

type Pop = {
	/** The size it starts with. */
	from?: number;
	/** How far below its place it starts, in pixels. */
	y?: number;
};

/** For what appears at its place: a menu, the „+”, a bar, a message. The origin of a menu is the button that opened it. */
export const pop = (node: Element, { from = 0.9, y = 0 }: Pop = {}): Run =>
	transition(
		node,
		(t, u) => `opacity: ${Math.min(t * 1.6, 1)}; transform: translateY(${y * u}px) scale(${from + (1 - from) * t})`,
		'base',
		spring
	);

/** For windows: a card from the bottom edge on the phone, a growing one in the middle on the computer. */
export function sheet(node: Element, swap: Swap = {}): Run {
	const css: Css = desk.current
		? (t) => `opacity: ${Math.min(t * 1.6, 1)}; transform: scale(${0.96 + 0.04 * t})`
		: (_, u) => `transform: translateY(calc(${u} * (100% + 24px)))`;
	return atOnce(transition(node, css, 'slow', (t) => spring(t, 0.9, 9)), swap);
}

/** For the menu of the phone, which comes out from under the top bar. */
export const drawer = (node: Element): Run => transition(node, (_, u) => `transform: translateY(${-100 * u}%)`, 'slow', cubicOut);

/** For a skeleton: it goes away over the content that has come, without holding its place. */
export function dissolve(node: HTMLElement): TransitionConfig {
	node.style.width = `${node.offsetWidth}px`;
	node.style.position = 'absolute';
	return { duration: time('quick'), css: (t) => `opacity: ${t}` };
}
