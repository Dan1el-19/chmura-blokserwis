import { splitName } from '../files/format.js';

const MAX_LENGTH = 64;
/** Without letters that look like digits. Its 32 characters let five random bits pick one evenly. */
const ALPHABET = 'abcdefghijkmnpqrstuvwxyz23456789';
const RANDOM_LENGTH = 8;

export function randomPart(): string {
	return Array.from(crypto.getRandomValues(new Uint8Array(RANDOM_LENGTH)), (byte) => ALPHABET[byte & 31]).join('');
}

/** An address made of the file name; the random part keeps other people from guessing it. */
export function addressFrom(name: string, random: string): string {
	const words = splitName(name)
		.stem.toLowerCase()
		.replaceAll('ł', 'l')
		.normalize('NFD')
		.replace(/\p{M}/gu, '')
		.replace(/[^a-z0-9]+/g, '-')
		.slice(0, MAX_LENGTH - random.length - 1)
		.replace(/^-+|-+$/g, '');
	return words ? `${words}-${random}` : random;
}

export function isValidAddress(address: string): boolean {
	return address.length >= 3 && address.length <= MAX_LENGTH && /^[a-z0-9][a-z0-9-]*[a-z0-9]$/.test(address);
}

export function pageUrl(address: string): string {
	return `${location.origin}/s/${address}`;
}

export function downloadUrl(address: string): string {
	return `${pageUrl(address)}/download`;
}
