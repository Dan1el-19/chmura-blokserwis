import { timestampDate, type Timestamp } from '@bufbuild/protobuf/wkt';

const UNITS = ['B', 'KB', 'MB', 'GB', 'TB'];
const number = new Intl.NumberFormat('pl-PL', { maximumFractionDigits: 1 });
const day = new Intl.DateTimeFormat('pl-PL', { day: 'numeric', month: 'short' });
const dayWithYear = new Intl.DateTimeFormat('pl-PL', { day: 'numeric', month: 'short', year: 'numeric' });

export function formatSize(bytes: bigint | number | undefined): string {
	if (bytes === undefined) return '';
	let value = Number(bytes);
	let unit = 0;
	// 999.95 already rounds to 1000, so it moves to the next unit.
	while (value >= 999.95 && unit < UNITS.length - 1) {
		value /= 1000;
		unit++;
	}
	return `${number.format(value)} ${UNITS[unit]}`;
}

export function formatDay(at: Timestamp | undefined, now: Date): string {
	if (!at) return '';
	const date = timestampDate(at);
	return (date.getFullYear() === now.getFullYear() ? day : dayWithYear).format(date);
}

/** The extension stays visible when a long name is cut. */
export function splitName(name: string): { stem: string; ext: string } {
	const ext = /(?<=.)\.[^.\s]{1,10}$/.exec(name)?.[0] ?? '';
	return { stem: name.slice(0, name.length - ext.length), ext };
}
