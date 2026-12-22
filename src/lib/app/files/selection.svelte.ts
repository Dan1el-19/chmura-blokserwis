import { SvelteSet } from 'svelte/reactivity';
import type { Entry } from '#lib/gen/unisourcecfl/catalog/v1/catalog_pb.js';

const plural = new Intl.PluralRules('pl');
const FORMS: Partial<Record<Intl.LDMLPluralRule, string>> = { one: 'zaznaczony', few: 'zaznaczone' };

export function countLabel(count: number): string {
	return `${count} ${FORMS[plural.select(count)] ?? 'zaznaczonych'}`;
}

/** What is selected on one list; an entry that leaves the list leaves the selection too. */
export class Selection {
	#visible: () => Entry[];
	#ids = new SvelteSet<string>();
	#last: string | undefined;
	readonly entries = $derived.by(() => this.#visible().filter((entry) => this.#ids.has(entry.id)));

	constructor(visible: () => Entry[]) {
		this.#visible = visible;
	}

	get count(): number {
		return this.entries.length;
	}

	has(id: string): boolean {
		return this.#ids.has(id);
	}

	/** With `range`, everything between this entry and the last changed one gets the same state. */
	toggle(id: string, range = false): void {
		const visible = this.#visible().map((entry) => entry.id);
		const from = range && this.#last !== undefined ? visible.indexOf(this.#last) : -1;
		const to = visible.indexOf(id);
		const changed = from < 0 || to < 0 ? [id] : visible.slice(Math.min(from, to), Math.max(from, to) + 1);
		const selected = !this.#ids.has(id);
		for (const item of changed) {
			if (selected) this.#ids.add(item);
			else this.#ids.delete(item);
		}
		this.#last = id;
	}

	all(): void {
		for (const { id } of this.#visible()) this.#ids.add(id);
	}

	clear(): void {
		this.#ids.clear();
		this.#last = undefined;
	}
}
