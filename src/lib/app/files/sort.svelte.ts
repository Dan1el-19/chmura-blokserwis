import type { FileType, SortBy } from '../data/catalog.js';

export type Sort = { by: SortBy; direction: 'ASC' | 'DESC'; fileType: FileType };

const NEWEST: Sort = { by: 'MODIFIED_AT', direction: 'DESC', fileType: 'ALL' };

export const SORT_LABELS: Record<SortBy, string> = {
	MODIFIED_AT: 'Data zmiany',
	CREATED_AT: 'Data dodania',
	NAME: 'Nazwa',
	SIZE: 'Rozmiar'
};
export const TYPE_LABELS: Record<FileType, string> = {
	ALL: 'Wszystkie pliki',
	IMAGE: 'Obrazy',
	PDF: 'PDF',
	AUDIO: 'Dźwięk',
	VIDEO: 'Wideo',
	TEXT: 'Tekst',
	OTHER: 'Inne'
};

function read(key: string): Sort {
	try {
		const { by, direction, fileType } = JSON.parse(localStorage.getItem(key) ?? '');
		if (Object.hasOwn(SORT_LABELS, by) && Object.hasOwn(TYPE_LABELS, fileType) && ['ASC', 'DESC'].includes(direction))
			return { by, direction, fileType };
	} catch {
		// Nothing saved, or damaged: start from the default.
	}
	return NEWEST;
}

/** The order chosen by one person in one space, remembered in this browser. */
export class SortChoice {
	#key: string;
	#value: Sort;

	constructor(userId: string, spaceId: string) {
		this.#key = `chmura:sortowanie:${userId}:${spaceId}`;
		this.#value = $state.raw(read(this.#key));
	}

	get value(): Sort {
		return this.#value;
	}

	/** The same column again turns the order around. */
	choose(by: SortBy): void {
		const { value } = this;
		const direction =
			value.by === by ? (value.direction === 'ASC' ? 'DESC' : 'ASC') : by === 'NAME' ? 'ASC' : 'DESC';
		this.#save({ ...value, by, direction });
	}

	filter(fileType: FileType): void {
		this.#save({ ...this.value, fileType });
	}

	#save(value: Sort): void {
		this.#value = value;
		try {
			localStorage.setItem(this.#key, JSON.stringify(value));
		} catch {
			// Storage can be full or blocked; the choice still works until the page closes.
		}
	}
}
