/* Temporary: the self-contained preview works. Removed before merge. */
import { pathToFileURL } from 'node:url';
import { expect, test } from 'playwright/test';

test.skip(!process.env.RECORD, 'only for the preview');
test('próbka działa', async ({ page, isMobile }) => {
	test.skip(!isMobile, 'telefon');
	const errors: string[] = [];
	page.on('pageerror', (error) => /ResizeObserver loop/.test(String(error)) || errors.push(String(error)));
	page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
	page.on('request', (request) => /^http/.test(request.url()) && errors.push(request.url()));
	await page.goto(pathToFileURL('demo/demo.html').href);
	const header = page.getByRole('banner');
	await expect(page.getByRole('row', { name: 'Dach' })).toBeVisible();
	await page.getByRole('button', { name: 'Dodaj' }).tap();
	await page.getByRole('menuitem', { name: 'Nowy folder' }).tap();
	await page.getByLabel('Nazwa').fill('Nowy');
	await page.getByRole('button', { name: 'Utwórz' }).tap();
	await expect(page.getByRole('row', { name: 'Nowy' })).toBeVisible();
	await page.getByRole('button', { name: 'Dach' }).first().tap();
	await expect(page.getByRole('dialog').getByRole('img')).toBeVisible();
	await page.goBack();
	await expect(page.getByRole('dialog')).toHaveCount(0);
	await page.getByRole('link', { name: 'Umowy' }).tap();
	await expect(header.getByRole('heading', { name: 'Umowy' })).toBeVisible();
	await page.goBack();
	await expect(header.getByRole('heading', { name: 'Pliki wspólne' })).toBeVisible();
	await page.getByRole('button', { name: 'Działania: Elewacja' }).tap();
	await page.getByRole('menuitem', { name: 'Do kosza' }).tap();
	await expect(page.getByRole('row', { name: 'Elewacja' })).toHaveCount(0);
	for (const [link, title] of [['Wyceny', 'Wyceny'], ['Kosz', 'Kosz'], ['Ustawienia', 'Ustawienia']]) {
		await header.getByRole('button', { name: 'Otwórz menu' }).tap();
		await header.getByRole('link', { name: link }).tap();
		await expect(header.getByRole('heading', { name: title })).toBeVisible();
		if (link === 'Wyceny') {
			await expect(page.getByText('Kontrola dostępu').first()).toBeVisible();
			await page.getByText('Kontrola dostępu').first().tap();
			await expect(header.getByRole('link', { name: 'Wróć do: Wyceny' })).toBeVisible();
			await page.waitForTimeout(500);
		}
	}
	expect(errors).toEqual([]);
});
