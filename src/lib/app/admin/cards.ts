import type { Component } from 'svelte';
import { HardDrives } from 'phosphor-svelte';

export type AdminCard = {
	/** The last part of the address. Bookmarks use it, so it does not change. */
	id: string;
	name: string;
	/** What can be done here, in a few words. */
	about: string;
	icon: Component<{ size?: number; weight?: 'duotone' }>;
	/** Loaded only when someone opens the card. */
	load: () => Promise<{ default: Component }>;
};

/** Every card of the admin panel, in the order it shows them. `docs/admin-cards.md` says how to add one. */
export const CARDS: AdminCard[] = [
	{
		id: 'magazyn',
		name: 'Magazyn',
		about: 'Zajęte miejsce i limity',
		icon: HardDrives,
		load: () => import('./storage/StorageCard.svelte')
	}
];
