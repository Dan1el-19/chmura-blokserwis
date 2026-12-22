const rules = new Intl.PluralRules('pl');
const number = new Intl.NumberFormat('pl-PL');

/** The number with the right form of the word: `counted(3, 'plik', 'pliki', 'plików')`. */
export function counted(count: number | bigint, one: string, few: string, many: string): string {
	const rule = rules.select(Number(count));
	return `${number.format(count)} ${rule === 'one' ? one : rule === 'few' ? few : many}`;
}
