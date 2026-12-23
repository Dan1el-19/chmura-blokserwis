import { expect, test, type Page } from 'playwright/test';
import { file, folder, openApp } from './support/app.js';

const picture = (color: string) =>
	`data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="800" height="470"><rect width="800" height="470" fill="${color}"/></svg>`)}`;
const entries = [
	folder('Umowy', { id: 'umowy' }),
	file('Elewacja.jpg'),
	file('Notatka.txt'),
	file('Rzut.dwg'),
	...Array.from({ length: 30 }, (_, index) => file(`Zdjęcie ${10 + index}.jpg`))
];
const previews = Object.fromEntries([
	['Elewacja.jpg', { mediaKind: 'IMAGE', url: picture('teal') }],
	['Notatka.txt', { mediaKind: 'TEXT', body: 'Klucze u administratora.' }],
	...Array.from({ length: 30 }, (_, index) => [`Zdjęcie ${10 + index}.jpg`, { mediaKind: 'IMAGE', url: picture('orange') }])
]);
const row = (page: Page, name: string) => page.getByRole('row', { name });

test('strzałki i przyciski zmieniają plik, a okno leży w całości na ekranie', async ({ page }) => {
	await openApp(page, { entries, previews });
	await row(page, 'Elewacja').getByRole('button').first().click();
	const dialog = page.getByRole('dialog');
	await expect(dialog.getByRole('img', { name: 'Elewacja.jpg' })).toBeInViewport();
	await expect(dialog.getByRole('button', { name: 'Poprzedni plik' })).toHaveCount(0);
	await page.keyboard.press('ArrowRight');
	await expect(dialog.getByText('Klucze u administratora.')).toBeVisible();
	await dialog.getByRole('button', { name: 'Następny plik' }).click();
	await expect(dialog.getByText('Tego pliku nie da się tu obejrzeć.')).toBeVisible();
	await page.keyboard.press('ArrowLeft');
	await page.keyboard.press('ArrowLeft');
	await expect(dialog.getByRole('img', { name: 'Elewacja.jpg' })).toBeVisible();
	await page.goBack();
	await expect(dialog).toHaveCount(0);
	await expect(page).toHaveURL('/');
});

test('Wstecz i Escape zamykają podgląd w tym samym miejscu listy', async ({ page, isMobile }) => {
	await openApp(page, { entries, previews });
	const target = row(page, 'Zdjęcie 35').getByRole('button').first();
	await target.scrollIntoViewIfNeeded();
	const scroll = await page.evaluate(() => scrollY);
	expect(scroll).toBeGreaterThan(0);
	await target.click();
	await expect(page.getByRole('dialog')).toBeVisible();
	await page.goBack();
	await expect(page.getByRole('dialog')).toHaveCount(0);
	expect(await page.evaluate(() => scrollY)).toBe(scroll);

	await target.focus();
	await page.keyboard.press('Enter');
	await expect(page.getByRole('dialog')).toBeVisible();
	await page.keyboard.press('Escape');
	await page.keyboard.press('Escape');
	await expect(page.getByRole('dialog')).toHaveCount(0);
	await expect(page).toHaveURL('/');
	await expect(target).toBeFocused();
	if (isMobile) return;
	expect(await page.evaluate(() => scrollY)).toBe(scroll);
});

test('działania z podglądu: zmiana nazwy zostawia go otwartym, a kosz zamyka', async ({ page }) => {
	await openApp(page, { entries, previews });
	await row(page, 'Rzut').getByRole('button').first().click();
	const dialog = page.getByRole('dialog').first();
	const action = async (name: string) => {
		await dialog.getByRole('button', { name: 'Więcej działań' }).click();
		await page.getByRole('menuitem', { name }).click();
	};
	await action('Zmień nazwę');
	await page.getByRole('textbox', { name: 'Nazwa' }).fill('Rzut parteru.dwg');
	await page.keyboard.press('Enter');
	await expect(dialog.getByRole('heading', { name: 'Rzut parteru.dwg' })).toBeVisible();
	const download = page.waitForEvent('download');
	await dialog.getByRole('button', { name: 'Pobierz' }).click();
	await download;
	await action('Do kosza');
	await expect(page.getByRole('dialog')).toHaveCount(0);
	await expect(page.getByRole('status')).toContainText('W koszu: 1');
	await expect(row(page, 'Rzut parteru')).toHaveCount(0);
});
