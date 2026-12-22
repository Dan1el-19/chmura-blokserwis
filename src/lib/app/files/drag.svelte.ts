import { createContext } from 'svelte';
import type { Entry } from '#lib/gen/unisourcecfl/catalog/v1/catalog_pb.js';
import type { Target } from '../data/changes.svelte.js';
import { countLabel } from './selection.svelte.js';

/** A folder that files can be dropped on; `path` holds the folders above it and the folder itself. */
export type DropPlace = { target: Target; path: Entry[] };

/** Whether every entry lies directly in the target already. */
export function alreadyIn(entries: Entry[], target: Pick<Target, 'spaceId' | 'folderId'>): boolean {
	return entries.every((entry) => entry.spaceId === target.spaceId && (entry.parentId ?? '') === target.folderId);
}

/** Entries dragged with the mouse to a folder, a part of the path or another space. */
export class Drag {
	entries = $state.raw<Entry[]>([]);
	#move: (entries: Entry[], target: Target) => void;

	constructor(move: (entries: Entry[], target: Target) => void) {
		this.#move = move;
	}

	canDrop({ target, path }: DropPlace): boolean {
		const dragged = this.entries;
		return (
			dragged.length > 0 && !alreadyIn(dragged, target) && !path.some((folder) => dragged.some(({ id }) => id === folder.id))
		);
	}

	start(event: DragEvent, entries: Entry[]): void {
		if (!event.dataTransfer) return;
		this.entries = entries;
		event.dataTransfer.effectAllowed = 'move';
		// Firefox starts no drag without data.
		event.dataTransfer.setData('text/plain', entries.map((entry) => entry.name).join('\n'));
		const label = document.createElement('div');
		label.textContent = entries.length === 1 ? entries[0].name : countLabel(entries.length);
		label.className = 'fixed -top-40 max-w-72 truncate rounded-xl bg-selection px-3.5 py-2 font-medium text-ink';
		document.body.appendChild(label);
		event.dataTransfer.setDragImage(label, -8, -8);
		setTimeout(() => label.remove());
	}

	end(): void {
		this.entries = [];
	}

	/** Makes the element accept drops; it carries `data-over` while something droppable is above it. */
	onto(place: DropPlace | undefined) {
		return (element: HTMLElement) => {
			if (!place) return;
			const leave = () => delete element.dataset.over;
			const over = (event: DragEvent) => {
				if (!this.canDrop(place)) return;
				event.preventDefault();
				event.dataTransfer!.dropEffect = 'move';
				element.dataset.over = '';
			};
			const out = (event: DragEvent) => {
				if (!element.contains(event.relatedTarget as Node | null)) leave();
			};
			const drop = (event: DragEvent) => {
				leave();
				if (!this.canDrop(place)) return;
				event.preventDefault();
				this.#move(this.entries, place.target);
				this.end();
			};
			const controller = new AbortController();
			const { signal } = controller;
			element.addEventListener('dragenter', over, { signal });
			element.addEventListener('dragover', over, { signal });
			element.addEventListener('dragleave', out, { signal });
			element.addEventListener('drop', drop, { signal });
			return () => {
				leave();
				controller.abort();
			};
		};
	}
}

export const [getDrag, setDrag] = createContext<Drag>();
