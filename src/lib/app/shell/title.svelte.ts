import { createContext } from 'svelte';

/** `name` is missing while it loads. `parent` adds the way back. */
export type Title = { name: string | undefined; parent?: { name: string; href: string } };

/** What the open page is called; on the phone the header shows it. */
export class PageTitle {
	#source = $state.raw<(() => Title | undefined) | null>(null);

	get current(): Title | undefined {
		return this.#source?.();
	}

	/** Call while the page component is created; the title goes away with the page. */
	show(source: () => Title | undefined): void {
		$effect.pre(() => {
			this.#source = source;
			return () => {
				if (this.#source === source) this.#source = null;
			};
		});
	}
}

export const [getPageTitle, setPageTitle] = createContext<PageTitle>();
