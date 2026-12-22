import { createContext } from 'svelte';

export type Notice = { text: string; undo?: () => void };

const SHOWN_MS = 3500;

/** One short message at a time. A message that can be undone stays until it is closed or replaced. */
export class Toasts {
	current = $state.raw<Notice | null>(null);
	#timer: ReturnType<typeof setTimeout> | undefined;

	show(text: string, undo?: () => void): void {
		clearTimeout(this.#timer);
		this.current = undo ? { text, undo } : { text };
		if (!undo) this.#timer = setTimeout(() => this.dismiss(), SHOWN_MS);
	}

	dismiss(): void {
		clearTimeout(this.#timer);
		this.current = null;
	}
}

export const [getToasts, setToasts] = createContext<Toasts>();
