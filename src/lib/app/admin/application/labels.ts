import type { Flags, FlagsEntry, Mode, Policy, PolicyEntry } from '../../data/admin.js';

export const MODES: { mode: Mode; name: string; effect: string }[] = [
	{ mode: 'normal', name: 'Normalny', effect: 'Aplikacja pobiera i wysyła dane.' },
	{ mode: 'local_only', name: 'Tylko na telefonie', effect: 'Synchronizacja stoi. Zmiany zapisują się na telefonie i czekają na wysłanie.' },
	{ mode: 'read_only', name: 'Tylko odczyt', effect: 'Aplikacja pobiera dane, ale nie pozwala nic zmienić ani wysłać.' },
	{ mode: 'maintenance', name: 'Przerwa techniczna', effect: 'Synchronizacja i zapisywanie stoją. Aplikacja pokazuje komunikat.' }
];

export const FLAGS: { flag: keyof Flags; name: string; about: string }[] = [
	{ flag: 'conflicts', name: 'Konflikty', about: 'Lista zmian, które się wykluczają, i ich rozwiązywanie' },
	{ flag: 'fakturowniaSearch', name: 'Wyszukiwanie w Fakturowni', about: 'Szukanie kontrahentów' },
	{ flag: 'historyUndo', name: 'Cofanie zmian', about: 'Cofanie zmian z historii w aplikacji' }
];

export const modeOf = (policy: Policy) => MODES.find(({ mode }) => mode === policy.mode) ?? { name: policy.mode, effect: '' };

export const samePolicy = (a: Policy, b: Policy) =>
	a.mode === b.mode && (a.maintenanceMessage ?? '') === (b.maintenanceMessage ?? '');
export const sameFlags = (a: Flags, b: Flags) => FLAGS.every(({ flag }) => a[flag] === b[flag]);

export function describePolicy(policy: Policy): string {
	const { name } = modeOf(policy);
	return policy.maintenanceMessage ? `${name}, komunikat: „${policy.maintenanceMessage}”` : name;
}

export function describeFlags(flags: Flags): string {
	const off = FLAGS.filter(({ flag }) => !flags[flag]).map(({ name }) => name);
	return off.length ? `Wyłączone: ${off.join(', ')}` : 'Wszystkie funkcje włączone';
}

export type Change = { kind: 'policy'; entry: PolicyEntry } | { kind: 'flags'; entry: FlagsEntry };

/** Both histories as one, the newest first. */
export function mergeHistory(policy: PolicyEntry[], flags: FlagsEntry[]): Change[] {
	return [
		...policy.map((entry): Change => ({ kind: 'policy', entry })),
		...flags.map((entry): Change => ({ kind: 'flags', entry }))
	].sort((a, b) => Date.parse(b.entry.createdAt) - Date.parse(a.entry.createdAt));
}
