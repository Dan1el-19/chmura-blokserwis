import { expect, test, type Page } from 'playwright/test';
import { openApp } from './support/app.js';

const settings = {
	revision: '3',
	maxUploadBytes: '2000000000',
	r2LimitBytes: '100000000000',
	rustfsLimitBytes: '20000000000',
	r2MaxCapacityBytes: '5000000000000',
	rustfsMaxCapacityBytes: '100000000000',
	r2UsedBytes: '42000000000',
	rustfsUsedBytes: '13000000000'
};

const openAs = (page: Page, canManage: boolean, path = '/') =>
	openApp(page, {
		path,
		answer: (method) => {
			if (method === 'GetUploadLimits') return { maxUploadBytes: '2000000000', canManage };
			if (method === 'GetStorageSettings') return { settings };
			return undefined;
		}
	});

test('administrator otwiera kartę z menu i wraca do listy', async ({ page, isMobile }) => {
	await openAs(page, true);
	if (isMobile) await page.getByRole('button', { name: 'Otwórz menu' }).click();
	await page.getByRole('link', { name: 'Administracja' }).click();
	await expect(page).toHaveURL('/admin');
	await expect(page.getByRole('heading', { level: 1, name: 'Administracja' })).toBeVisible();
	await expect(page.getByRole('button', { name: 'Szukaj', exact: true })).toHaveCount(0);

	await page.getByRole('main').getByRole('link', { name: 'Magazyn' }).click();
	await expect(page).toHaveURL('/admin/magazyn');
	await expect(page.getByRole('heading', { level: 1, name: 'Magazyn' })).toBeVisible();
	await expect(page.getByRole('textbox', { name: 'Limit R2 (GB)' })).toHaveValue('100');

	if (isMobile) await page.getByRole('link', { name: 'Wróć do: Administracja' }).click();
	else await page.getByRole('main').getByRole('link', { name: 'Administracja' }).click();
	await expect(page).toHaveURL('/admin');
});

test('zwykłe konto nie widzi wejścia, a pod adresem karty dostaje odmowę', async ({ page, isMobile }) => {
	const asked: string[] = [];
	page.on('request', (request) => asked.push(request.url()));
	await openAs(page, false, '/admin/magazyn');
	await expect(page.getByText('Ta strona jest tylko dla administratora.')).toBeVisible();
	if (isMobile) await page.getByRole('button', { name: 'Otwórz menu' }).click();
	await expect(page.getByRole('link', { name: 'Ustawienia' })).toBeVisible();
	// On the desktop the path above the title is the only one.
	await expect(page.getByRole('link', { name: 'Administracja', exact: true })).toHaveCount(isMobile ? 0 : 1);
	expect(asked.filter((url) => url.endsWith('/GetStorageSettings'))).toEqual([]);
});

for (const path of ['/admin', '/admin/magazyn'])
	test(`${path} mieści się na wąskim telefonie`, async ({ page }) => {
		await page.setViewportSize({ width: 320, height: 700 });
		await openAs(page, true, path);
		await expect(page.getByRole('main').getByRole(path === '/admin' ? 'link' : 'textbox').first()).toBeVisible();
		expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
	});
