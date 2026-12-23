import { beforeEach, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import type { BrowserMediaKind } from '#lib/media-preview.js';
import '../app.css';
import PreviewContent from './PreviewContent.svelte';

vi.mock('$app/navigation', () => ({ goto: vi.fn() }));
vi.mock('$app/state', () => ({ page: { url: new URL('http://localhost/'), state: {} } }));

const load = vi.fn();
const answer = (kind: BrowserMediaKind, url: string, fields: object = {}) => ({ kind, url, contentId: 'c1', ...fields });
/** One second of silence. */
function sound(): string {
	const bytes = new Uint8Array(44 + 8000);
	const view = new DataView(bytes.buffer);
	const text = (at: number, value: string) => [...value].forEach((letter, index) => (bytes[at + index] = letter.charCodeAt(0)));
	text(0, 'RIFF');
	view.setUint32(4, 36 + 8000, true);
	text(8, 'WAVEfmt ');
	view.setUint32(16, 16, true);
	view.setUint16(20, 1, true);
	view.setUint16(22, 1, true);
	view.setUint32(24, 8000, true);
	view.setUint32(28, 8000, true);
	view.setUint16(32, 1, true);
	view.setUint16(34, 8, true);
	text(36, 'data');
	view.setUint32(40, 8000, true);
	bytes.fill(128, 44);
	return URL.createObjectURL(new Blob([bytes], { type: 'audio/wav' }));
}
const textUrl = (value: string) => URL.createObjectURL(new Blob([value]));
const PIXEL = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';

beforeEach(() => vi.resetAllMocks());

it.each<[string, BrowserMediaKind, string]>([
	['a.jpg', 'IMAGE', 'img'],
	['a.mp4', 'VIDEO', 'video'],
	['a.mp3', 'AUDIO', 'audio']
])('%s ma właściwy podgląd', async (name, kind, element) => {
	load.mockResolvedValue(answer(kind, element === 'img' ? PIXEL : sound()));
	const { container } = await render(PreviewContent, { name: name, load });
	await vi.waitFor(() => expect(container.querySelector(element)).not.toBeNull());
});

it('tekst powyżej 1 MiB jest skrócony', async () => {
	load.mockResolvedValue(answer('TEXT', textUrl('a'.repeat(1024 * 1024 + 1))));
	const screen = await render(PreviewContent, { name: 'a.txt', load });
	await expect.element(screen.getByText('Podgląd skrócono. Pobierz plik, aby zobaczyć całość.')).toBeInTheDocument();
});

it('plik bez podglądu o nic nie pyta', async () => {
	const screen = await render(PreviewContent, { name: 'Rzut.dwg', load });
	await expect.element(screen.getByText('Tego pliku nie da się tu obejrzeć.')).toBeVisible();
	expect(load).not.toHaveBeenCalled();
});

it('nagranie gra dalej od tego samego miejsca pod nowym adresem', async () => {
	const second = sound();
	const expiresAt = new Date(Date.now() + 600).toISOString();
	load
		.mockResolvedValueOnce(answer('AUDIO', sound(), { expiresAt }))
		.mockResolvedValue(answer('AUDIO', second));
	const { container } = await render(PreviewContent, { name: 'a.wav', load });
	const player = await vi.waitFor(() => {
		const found = container.querySelector('audio')!;
		expect(found.readyState).toBeGreaterThan(0);
		return found;
	});
	player.currentTime = 0.5;
	await vi.waitFor(() => expect(player.src).toBe(second));
	await vi.waitFor(() => expect(player.currentTime).toBeCloseTo(0.5, 1));
	expect(load).toHaveBeenCalledTimes(2);
});

it('zły adres odnawia się raz, a potem jest komunikat i ponowienie', async () => {
	load.mockResolvedValue(answer('IMAGE', 'data:image/png;base64,x'));
	const screen = await render(PreviewContent, { name: 'a.png', load });
	await expect.element(screen.getByRole('alert')).toMatchTextContent('Nie udało się wczytać podglądu.');
	expect(load).toHaveBeenCalledTimes(2);
	load.mockRejectedValue(new Error('Nie znaleziono elementu.'));
	await screen.getByRole('button', { name: 'Spróbuj ponownie' }).click();
	await expect.element(screen.getByRole('alert')).toMatchTextContent('Nie znaleziono elementu.');
});

it('zamknięty podgląd nie gra ani nie czeka na odpowiedź', async () => {
	load.mockResolvedValue(answer('AUDIO', sound()));
	const { container, unmount } = await render(PreviewContent, { name: 'a.wav', load });
	const player = await vi.waitFor(() => container.querySelector('audio') ?? Promise.reject());
	await unmount();
	expect(player.paused).toBe(true);
	expect(player.hasAttribute('src')).toBe(false);
	expect(load.mock.calls[0][0].aborted).toBe(true);
});

/** A PDF with empty pages of the given width and height. */
function pdf(...pages: [number, number][]): string {
	const kids = pages.map((_, index) => `${index + 3} 0 R`).join(' ');
	const body = [
		'1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj',
		`2 0 obj<</Type/Pages/Count ${pages.length}/Kids[${kids}]>>endobj`,
		...pages.map(([w, h], index) => `${index + 3} 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${w} ${h}]>>endobj`)
	].join('\n');
	return URL.createObjectURL(new Blob([`%PDF-1.4\n${body}\ntrailer<</Root 1 0 R>>\n%%EOF`]));
}

it('PDF pokazuje wszystkie strony w ich proporcjach, a rysuje tylko bliskie', async () => {
	load.mockResolvedValue(answer('PDF', pdf([600, 800], [800, 600], ...Array.from({ length: 8 }, (): [number, number] => [600, 800]))));
	const screen = await render(PreviewContent, { name: 'a.pdf', load });
	await expect.element(screen.getByRole('group', { name: 'Strona 10', exact: true })).toBeInTheDocument();
	const box = (number: number) => screen.getByRole('group', { name: `Strona ${number}`, exact: true }).element();
	const canvas = (number: number) => box(number).querySelector('canvas')!;
	await vi.waitFor(() => expect(canvas(1).width).toBeGreaterThan(0));
	await vi.waitFor(() => {
		const { width, height } = box(2).getBoundingClientRect();
		expect(width / height).toBeCloseTo(4 / 3, 1);
	});
	expect(canvas(10).width).toBe(0);
	expect(screen.container.scrollWidth).toBeLessThanOrEqual(screen.container.clientWidth);
	await expect.element(screen.getByRole('button', { name: 'Powiększ dokument' })).toBeInTheDocument();
});

it.each([
	['uszkodzony PDF', () => textUrl('%PDF-uszkodzony')],
	['plik, który nie jest PDF', () => textUrl('zwykły tekst')],
	['PDF powyżej 20 MB', () => URL.createObjectURL(new Blob(['%PDF-', new Uint8Array(20 * 1024 * 1024)]))]
])('%s: zostaje ikona i jedno zdanie', async (_, url) => {
	load.mockResolvedValue(answer('PDF', url()));
	const screen = await render(PreviewContent, { name: 'a.pdf', load });
	await expect.element(screen.getByText('Tego pliku nie da się tu obejrzeć.')).toBeVisible();
	expect(load).toHaveBeenCalledTimes(1);
});

it('PDF pod nieaktualnym adresem prosi o nowy', async () => {
	load.mockResolvedValueOnce(answer('PDF', 'blob:http://localhost/brak')).mockResolvedValue(answer('PDF', pdf([600, 800])));
	const screen = await render(PreviewContent, { name: 'a.pdf', load });
	await expect.element(screen.getByRole('group', { name: 'Strona 1' })).toBeInTheDocument();
	expect(load).toHaveBeenCalledTimes(2);
});
