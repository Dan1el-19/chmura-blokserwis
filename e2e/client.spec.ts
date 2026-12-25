import { expect, test as base, type Page } from 'playwright/test';
import type { FakeLink, FakeNode } from './support/share-api.js';
import { pdfFile } from './support/pdf.js';

const API = 'http://localhost:8787/test';
type Link = {
	address: string;
	/** Creates the link or changes it. */
	set: (link: Partial<FakeLink>) => Promise<void>;
	/** Ends every access given for the password. */
	expire: () => Promise<void>;
	read: () => Promise<{ visits: number; unlocks: number; downloads: string[] }>;
};
const test = base.extend<{ link: Link }>({
	link: async ({ request }, use) => {
		const address = `oferta-${crypto.randomUUID().slice(0, 8)}`;
		await use({
			address,
			set: async (data) => void (await request.put(`${API}/${address}`, { data })),
			expire: async () => void (await request.delete(`${API}/${address}`)),
			read: async () => (await request.get(`${API}/${address}`)).json()
		});
	}
});

const base64 = (text: string) => Buffer.from(text).toString('base64');
const picture = (id: string, name: string, color = 'teal'): FakeNode => ({
	id,
	name,
	type: 'image/svg+xml',
	content: base64(`<svg xmlns="http://www.w3.org/2000/svg" width="800" height="470"><rect width="800" height="470" fill="${color}"/></svg>`)
});
const pdf = (name: string, pages: number): FakeNode => ({
	id: 'pdf',
	name,
	type: 'application/pdf',
	content: pdfFile(pages).toString('base64')
});
const photos: FakeNode = {
	id: 'zdjecia',
	name: 'Zdjęcia przed montażem',
	children: [
		picture('ulica', 'Elewacja od ulicy.jpg'),
		{ id: 'rzut', name: 'Rzut parteru.dwg', content: base64('dwg') },
		{ id: 'piwnica', name: 'Piwnica', children: [picture('korytarz', 'Korytarz.jpg', 'orange'), picture('rozdzielnia', 'Rozdzielnia.jpg')] }
	]
};
const title = (page: Page, name: string) => page.getByRole('heading', { level: 1, name, exact: true });
/** The page reports a visit once its buttons work. */
async function openLink(page: Page, address: string) {
	const ready = page.waitForRequest((request) => request.url().endsWith('/visit'));
	await page.goto(`/s/${address}`);
	await ready;
}
const fits = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);

test('nieaktywny link, nagłówki i brak logowania', async ({ page, link }) => {
	const hosts = new Set<string>();
	page.on('request', (request) => hosts.add(new URL(request.url()).hostname));
	const response = await page.goto(`/s/${link.address}`);
	await expect(title(page, 'Ten link już nie działa')).toBeVisible();
	await expect(page.getByText('Poproś o nowy osobę, która Ci go wysłała.')).toBeVisible();
	expect(response!.headers()).toMatchObject({
		'cache-control': 'no-store, private',
		'x-robots-tag': 'noindex, nofollow, noarchive',
		'referrer-policy': 'no-referrer'
	});
	await page.waitForLoadState('networkidle');
	expect([...hosts]).toEqual(['127.0.0.1']);
});

test('awaria nie udaje nieaktywnego linku i da się ponowić', async ({ page, link }) => {
	await link.set({ root: photos, status: 503 });
	await openLink(page, link.address);
	await expect(title(page, 'Nie udało się otworzyć linku')).toBeVisible();
	await link.set({ root: photos });
	await page.getByRole('button', { name: 'Spróbuj ponownie' }).click();
	await expect(title(page, 'Zdjęcia przed montażem')).toBeVisible();
});

test('plik na wyłączonym serwerze', async ({ page, link }) => {
	await link.set({ root: pdf('Oferta.pdf', 1) });
	await openLink(page, link.address);
	await link.set({ root: pdf('Oferta.pdf', 1), status: 503, code: 'SERVER_OFF' });
	await page.getByRole('button', { name: 'Pobierz' }).click();
	await expect(title(page, 'Serwer jest teraz wyłączony')).toBeVisible();
	await page.getByRole('link', { name: 'Wróć do pliku' }).click();
	const again = page.getByRole('button', { name: 'Spróbuj ponownie' });
	await expect(again).toBeVisible();
	await expect(title(page, 'Serwer jest teraz wyłączony')).toBeVisible();
	await link.set({ root: pdf('Oferta.pdf', 1) });
	await again.click();
	await expect(title(page, 'Oferta.pdf')).toBeVisible();
});

test('hasło: nazwa jest ukryta, złe czyści pole, dobre otwiera plik', async ({ page, link }) => {
	await link.set({ root: picture('ulica', 'Elewacja od ulicy.jpg'), password: 'dobre-haslo' });
	const response = await page.goto(`/s/${link.address}`);
	expect(await response!.text()).not.toContain('Elewacja');
	await expect(title(page, 'Podaj hasło')).toBeVisible();
	const field = page.getByLabel('Hasło');
	const open = page.getByRole('button', { name: 'Otwórz' });
	await expect(open).toBeDisabled();
	await field.fill('zle-haslo');
	await open.click();
	await expect(page.getByText('Hasło jest nieprawidłowe.')).toBeVisible();
	await expect(field).toHaveValue('');
	await field.fill('dobre-haslo');
	await field.press('Enter');
	await expect(title(page, 'Elewacja od ulicy.jpg')).toBeFocused();
	await expect(page.getByRole('img', { name: 'Elewacja od ulicy.jpg' })).toBeVisible();
	expect(page.url()).not.toContain('haslo');
	await page.reload();
	await expect(title(page, 'Elewacja od ulicy.jpg')).toBeVisible();
});

test('po dziesięciu próbach trzeba poczekać', async ({ page, link }) => {
	await link.set({ root: photos, password: 'dobre-haslo', unlocks: 10 } as Partial<FakeLink>);
	await page.goto(`/s/${link.address}`);
	await page.getByLabel('Hasło').fill('dobre-haslo');
	await page.getByRole('button', { name: 'Otwórz' }).click();
	await expect(page.getByText('Za dużo prób. Spróbuj ponownie za minutę.')).toBeVisible();
});

test('dostęp wygasa: hasło jeszcze raz i ten sam podfolder', async ({ page, link }) => {
	await link.set({ root: photos, password: 'dobre-haslo' });
	const unlock = async () => {
		await page.getByLabel('Hasło').fill('dobre-haslo');
		await page.getByRole('button', { name: 'Otwórz' }).click();
	};
	await page.goto(`/s/${link.address}`);
	await unlock();
	await page.getByRole('link', { name: 'Piwnica' }).click();
	await expect(title(page, 'Piwnica')).toBeVisible();
	await link.expire();
	await page.getByRole('link', { name: 'Korytarz.jpg' }).click();
	await expect(title(page, 'Podaj hasło')).toBeVisible();
	await unlock();
	await expect(title(page, 'Korytarz.jpg')).toBeVisible();
	await page.getByRole('link', { name: 'Piwnica' }).click();
	await expect(title(page, 'Piwnica')).toBeVisible();
});

test('plik: podgląd, jedno pobranie za dwa naciśnięcia i jedna wizyta', async ({ page, link, isMobile }) => {
	await link.set({ root: pdf('Oferta na domofony.pdf', 3) });
	await page.goto(`/s/${link.address}`);
	await expect(title(page, 'Oferta na domofony.pdf')).toBeVisible();
	await expect(page.getByRole('group', { name: 'Strona 3' })).toBeAttached();
	const button = page.getByRole('button', { name: 'Pobierz' });
	await expect(button).toBeInViewport({ ratio: 1 });
	expect(await fits(page)).toBe(true);
	if (isMobile) {
		await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
		const [last, bar] = [await page.getByRole('group', { name: 'Strona 3' }).boundingBox(), await button.boundingBox()];
		expect(last!.y + last!.height).toBeLessThan(bar!.y);
	}
	const download = page.waitForEvent('download');
	await button.dblclick();
	expect((await download).url()).toContain(`/content/${link.address}/pdf`);
	await expect(page.getByRole('status').filter({ hasText: 'Pobieranie' })).toBeVisible();
	await expect.poll(async () => (await link.read()).downloads.length).toBe(1);
	await page.waitForTimeout(5100);
	await button.click();
	await expect.poll(async () => (await link.read()).downloads.length).toBe(2);
	expect((await link.read()).visits).toBe(1);
});

test('powiększenie zamyka przycisk, Escape i Wstecz', async ({ page, link }) => {
	await link.set({ root: pdf('Oferta na domofony.pdf', 2) });
	await page.goto(`/s/${link.address}`);
	const zoom = page.getByRole('button', { name: 'Powiększ dokument' });
	const dialog = page.getByRole('dialog', { name: 'Oferta na domofony.pdf' });
	await zoom.click({ position: { x: 40, y: 40 } });
	await expect(dialog.getByText('Montaz domofonu').first()).toBeAttached();
	await dialog.getByRole('button', { name: 'Zamknij powiększenie' }).click();
	await expect(dialog).toHaveCount(0);
	await zoom.focus();
	await page.keyboard.press('Enter');
	await expect(dialog).toBeVisible();
	await page.keyboard.press('Escape');
	await expect(dialog).toHaveCount(0);
	await expect(zoom).toBeFocused();
	await page.keyboard.press('Enter');
	await expect(dialog).toBeVisible();
	await page.goBack();
	await expect(dialog).toHaveCount(0);
	await expect(page).toHaveURL(`/s/${link.address}`);
});

test('wyczerpany limit zastępuje pobieranie zdaniem', async ({ page, link }) => {
	await link.set({ root: photos, maxDownloads: 0 });
	await page.goto(`/s/${link.address}`);
	await expect(page.getByText('Limit pobrań został wyczerpany.')).toBeVisible();
	await expect(page.getByRole('button', { name: /Pobierz/ })).toHaveCount(0);
	await page.getByRole('link', { name: 'Elewacja od ulicy.jpg' }).click();
	await expect(title(page, 'Elewacja od ulicy.jpg')).toBeVisible();
	await expect(page.getByText('Limit pobrań został wyczerpany.')).toBeVisible();
	await expect(page.getByRole('button')).toHaveCount(0);
});

test('ostatnie pobranie: przycisk znika bez odświeżania, a podgląd zostaje', async ({ page, link }) => {
	await link.set({ root: picture('ulica', 'Elewacja od ulicy.jpg'), maxDownloads: 1 });
	await openLink(page, link.address);
	const download = page.waitForEvent('download');
	await page.getByRole('button', { name: 'Pobierz' }).click();
	await download;
	await expect(page.getByRole('button', { name: 'Pobierz' })).toHaveCount(0, { timeout: 8000 });
	await expect(page.getByRole('status').filter({ hasText: 'Limit pobrań został wyczerpany.' })).toBeVisible();
	await expect(page.getByRole('paragraph').filter({ hasText: 'Limit pobrań został wyczerpany.' })).toBeVisible();
	await expect(page.getByRole('img', { name: 'Elewacja od ulicy.jpg' })).toBeVisible();
});

test('ostatnie pobranie z folderu usuwa przyciski przy plikach', async ({ page, link }) => {
	await link.set({ root: photos, maxDownloads: 1 });
	await openLink(page, link.address);
	const download = page.waitForEvent('download');
	await page.getByRole('button', { name: 'Pobierz: Rzut parteru.dwg' }).click();
	await download;
	await expect(page.getByRole('paragraph').filter({ hasText: 'Limit pobrań został wyczerpany.' })).toBeVisible({ timeout: 8000 });
	await expect(page.getByRole('button', { name: /Pobierz/ })).toHaveCount(0);
});

test('awaria po pobraniu nie zasłania strony', async ({ page, link }) => {
	await link.set({ root: picture('ulica', 'Elewacja od ulicy.jpg'), maxDownloads: 5 });
	await openLink(page, link.address);
	const download = page.waitForEvent('download');
	await page.getByRole('button', { name: 'Pobierz' }).click();
	await download;
	const checked = page.waitForResponse((response) => response.url().includes('isUsedUp'));
	await link.set({ status: 503 });
	await checked;
	await expect(title(page, 'Elewacja od ulicy.jpg')).toBeVisible();
	await expect(page.getByRole('button', { name: 'Pobierz' })).toBeVisible();
});

test('nieudane pobieranie: każdy powód ma swoją stronę i drogę z powrotem', async ({ page, link }) => {
	const failures = [
		[404, 'Tego pliku nie można już pobrać'],
		[409, 'To pobieranie wygasło'],
		[410, 'Limit pobrań został wyczerpany'],
		[503, 'Nie udało się pobrać pliku']
	] as const;
	for (const [status, name] of failures) {
		await link.set({ root: picture('ulica', 'Elewacja od ulicy.jpg'), status });
		const response = await page.goto(`/s/${link.address}/download`);
		expect(response!.status()).toBe(status);
		expect(response!.headers()).toMatchObject({
			'cache-control': 'no-store, private',
			'x-robots-tag': 'noindex, nofollow, noarchive',
			'referrer-policy': 'no-referrer'
		});
		await expect(title(page, name)).toBeVisible();
		expect(await fits(page)).toBe(true);
	}
	await link.set({ root: picture('ulica', 'Elewacja od ulicy.jpg') });
	await page.getByRole('link', { name: 'Wróć do pliku' }).click();
	await expect(title(page, 'Elewacja od ulicy.jpg')).toBeVisible();
	await link.set({ root: photos, status: 503 });
	await page.goto(`/s/${link.address}/download?file=ulica`);
	await expect(page.getByRole('link', { name: 'Wróć do folderu' })).toBeVisible();
});

test('nieudany podgląd nie blokuje pobierania', async ({ page, link }) => {
	await link.set({ root: { ...picture('ulica', 'Elewacja od ulicy.jpg'), content: base64('nie obraz') } });
	await page.goto(`/s/${link.address}`);
	await expect(page.getByRole('alert')).toContainText('Nie udało się wczytać podglądu.');
	const download = page.waitForEvent('download');
	await page.getByRole('button', { name: 'Pobierz' }).click();
	await download;
});

test('folder: kolejność, podfolder, plik, Wstecz, Escape i odświeżenie', async ({ page, link }) => {
	await link.set({ root: photos });
	await page.goto(`/s/${link.address}`);
	await expect(page.getByRole('listitem').getByRole('link')).toHaveText(['Piwnica', 'Elewacja od ulicy.jpg', 'Rzut parteru.dwg']);
	await page.getByRole('link', { name: 'Piwnica' }).click();
	await page.getByRole('link', { name: 'Korytarz.jpg' }).click();
	await expect(page.getByRole('img', { name: 'Korytarz.jpg' })).toBeVisible();
	await page.reload();
	await expect(title(page, 'Korytarz.jpg')).toBeVisible();
	await page.goBack();
	await expect(title(page, 'Piwnica')).toBeVisible();
	await page.goBack();
	await expect(title(page, 'Zdjęcia przed montażem')).toBeVisible();

	await page.getByRole('link', { name: 'Piwnica' }).click();
	await page.getByRole('link', { name: 'Rozdzielnia.jpg' }).click();
	await page.getByRole('button', { name: 'Powiększ zdjęcie' }).click();
	await expect(page.getByRole('dialog')).toBeVisible();
	await page.keyboard.press('Escape');
	await expect(page.getByRole('dialog')).toHaveCount(0);
	await expect(title(page, 'Rozdzielnia.jpg')).toBeVisible();
	await page.keyboard.press('Escape');
	await expect(title(page, 'Piwnica')).toBeVisible();
	await page.getByRole('link', { name: 'Zdjęcia przed montażem' }).click();
	await expect(title(page, 'Zdjęcia przed montażem')).toBeVisible();
	await expect(page).toHaveURL(`/s/${link.address}`);
	const download = page.waitForEvent('download');
	await page.getByRole('button', { name: 'Pobierz: Rzut parteru.dwg' }).click();
	expect((await download).url()).toContain('/rzut');
});

test('szybko otwarty drugi plik wygrywa ze spóźnionym pierwszym', async ({ page, link }) => {
	await link.set({ root: photos, delay: { ulica: 1500 } });
	await openLink(page, link.address);
	await page.getByRole('link', { name: 'Elewacja od ulicy.jpg' }).click();
	await page.getByRole('link', { name: 'Rzut parteru.dwg' }).click();
	await expect(title(page, 'Rzut parteru.dwg')).toBeVisible();
	await page.waitForTimeout(1800);
	await expect(title(page, 'Rzut parteru.dwg')).toBeVisible();
	await expect(page.getByText('Tego pliku nie da się tu obejrzeć.')).toBeVisible();
});

test('plik i folder spoza linku, pusty folder i długa nazwa', async ({ page, link }) => {
	const long = `${'Bardzo-dluga-nazwa-zdjecia-'.repeat(6)}.jpg`;
	await link.set({ root: { ...photos, children: [picture('dluga', long), { id: 'pusty', name: 'Pusty', children: [] }] } });
	for (const query of ['plik=obcy', 'folder=obcy']) {
		await page.goto(`/s/${link.address}?${query}`);
		await expect(title(page, 'Ten link już nie działa')).toBeVisible();
	}
	await page.setViewportSize({ width: 320, height: 640 });
	await page.goto(`/s/${link.address}`);
	expect(await fits(page)).toBe(true);
	await page.getByRole('link', { name: long }).click();
	await expect(title(page, long)).toBeVisible();
	expect(await fits(page)).toBe(true);
	await page.goto(`/s/${link.address}?folder=pusty`);
	await expect(page.getByText('Ten folder jest pusty.')).toBeVisible();
});

test('folder powyżej 1000 plików ma dalszy ciąg', async ({ page, link }) => {
	const children = Array.from({ length: 1010 }, (_, index) => ({ id: `p${index}`, name: `Plik ${index}.dwg` }));
	await link.set({ root: { ...photos, children } });
	await openLink(page, link.address);
	await expect(page.getByRole('listitem')).toHaveCount(1000);
	await page.getByRole('button', { name: 'Pokaż więcej' }).click();
	await expect(page.getByRole('listitem')).toHaveCount(1010);
	await expect(page.getByRole('button', { name: 'Pokaż więcej' })).toHaveCount(0);
});
