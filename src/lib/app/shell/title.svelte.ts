import { createContext } from 'svelte';

/** `name` is missing while it loads. `parent` adds the way back; `back` says where it leads when the name does not. */
export type Title = { name: string | undefined; parent?: { name: string; href: string; back?: string } };

/** What the open page is called; on the phone the header shows it. */
export class PageTitle {
	#source = $state.raw<(() => Title | undefined) | null>(null);
	/** Not reactive: while an old page goes away, state still reads as it was before the new page came. */
	#owner: symbol | undefined;

	get current(): Title | undefined {
		return this.#source?.();
	}

	/** Call while the page component is created; the title goes away with the page. */
	show(source: () => Title | undefined): void {
		$effect.pre(() => {
			const owner = Symbol();
			this.#owner = owner;
			this.#source = source;
			return () => {
				if (this.#owner === owner) this.#source = null;
			};
		});
	}
}

export const [getPageTitle, setPageTitle] = createContext<PageTitle>();
