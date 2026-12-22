import { timestampFromDate } from '@bufbuild/protobuf/wkt';
import { Code, ConnectError } from '@connectrpc/connect';
import { beforeEach, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { PreviewMediaKind, type Entry } from '#lib/gen/unisourcecfl/catalog/v1/catalog_pb.js';
import PreviewContent from './PreviewContent.svelte';

const { getPreview } = vi.hoisted(() => ({ getPreview: vi.fn() }));
vi.mock('#lib/api.js', () => ({ catalog: { getPreview } }));

const file = (name: string) => ({ id: name, name, spaceId: 'main', kind: 2 }) as Entry;
const answer = (mediaKind: PreviewMediaKind, url: string, fields: object = {}) => ({ mediaKind, url, contentId: 'c1', ...fields });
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

it.each([
	['a.jpg', PreviewMediaKind.IMAGE, 'img'],
	['a.pdf', PreviewMediaKind.PDF, 'iframe'],
	['a.mp4', PreviewMediaKind.VIDEO, 'video'],
	['a.mp3', PreviewMediaKind.AUDIO, 'audio']
])('%s ma właściwy podgląd', async (name, kind, element) => {
	getPreview.mockResolvedValue(answer(kind, element === 'img' ? PIXEL : element === 'iframe' ? 'about:blank' : sound()));
	const { container } = await render(PreviewContent, { file: file(name) });
	await vi.waitFor(() => expect(container.querySelector(element)).not.toBeNull());
});

it('tekst powyżej 1 MiB jest skrócony', async () => {
	getPreview.mockResolvedValue(answer(PreviewMediaKind.TEXT, textUrl('a'.repeat(1024 * 1024 + 1))));
	const screen = await render(PreviewContent, { file: file('a.txt') });
	await expect.element(screen.getByText('Podgląd skrócono. Pobierz plik, aby zobaczyć całość.')).toBeInTheDocument();
});

it('plik bez podglądu o nic nie pyta', async () => {
	const screen = await render(PreviewContent, { file: file('Rzut.dwg') });
	await expect.element(screen.getByText('Tego pliku nie da się tu obejrzeć.')).toBeVisible();
	expect(getPreview).not.toHaveBeenCalled();
});

it('nagranie gra dalej od tego samego miejsca pod nowym adresem', async () => {
	const second = sound();
	const expiresAt = timestampFromDate(new Date(Date.now() + 600));
	getPreview
		.mockResolvedValueOnce(answer(PreviewMediaKind.AUDIO, sound(), { expiresAt }))
		.mockResolvedValue(answer(PreviewMediaKind.AUDIO, second));
	const { container } = await render(PreviewContent, { file: file('a.wav') });
	const player = await vi.waitFor(() => {
		const found = container.querySelector('audio')!;
		expect(found.readyState).toBeGreaterThan(0);
		return found;
	});
	player.currentTime = 0.5;
	await vi.waitFor(() => expect(player.src).toBe(second));
	await vi.waitFor(() => expect(player.currentTime).toBeCloseTo(0.5, 1));
	expect(getPreview).toHaveBeenCalledTimes(2);
});

it('zły adres odnawia się raz, a potem jest komunikat i ponowienie', async () => {
	getPreview.mockResolvedValue(answer(PreviewMediaKind.IMAGE, 'data:image/png;base64,x'));
	const screen = await render(PreviewContent, { file: file('a.png') });
	await expect.element(screen.getByRole('alert')).toMatchTextContent('Nie udało się wczytać podglądu.');
	expect(getPreview).toHaveBeenCalledTimes(2);
	getPreview.mockRejectedValue(new ConnectError('', Code.NotFound));
	await screen.getByRole('button', { name: 'Spróbuj ponownie' }).click();
	await expect.element(screen.getByRole('alert')).toMatchTextContent('Nie znaleziono elementu.');
});

it('zamknięty podgląd nie gra ani nie czeka na odpowiedź', async () => {
	getPreview.mockResolvedValue(answer(PreviewMediaKind.AUDIO, sound()));
	const { container, unmount } = await render(PreviewContent, { file: file('a.wav') });
	const player = await vi.waitFor(() => container.querySelector('audio') ?? Promise.reject());
	await unmount();
	expect(player.paused).toBe(true);
	expect(player.hasAttribute('src')).toBe(false);
	expect(getPreview.mock.calls[0][1].signal.aborted).toBe(true);
});
