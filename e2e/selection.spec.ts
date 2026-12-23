import { expect, test, type Page } from 'playwright/test';
import { file, folder, openApp } from './support/app.js';

const entries = [folder('Umowy'), file('Oferta.pdf'), file('Plan.dwg'), file('Zdjęcie.jpg')];
const bar = (page: Page) => page.getByRole('toolbar', { name: 'Zaznaczone pliki' });
const box = (page: Page, name: string) => page.getByRole('checkbox', { name: `Zaznacz: ${name}` });
const row = (page: Page, name: string) => page.getByRole('row', { name });
const action = async (page: Page, name: string) => {
	await bar(page).getByRole('button', { name: 'Więcej działań' }).click();
	await page.getByRole('menuitem', { name, exact: true }).click();
};

test('skróty: Shift, P, Ctrl+A i Escape', async ({ page, isMobile }) => {
	test.skip(isMobile, 'skróty są tylko na komputerze');
	await openApp(page, { entries });
	const icon = row(page, 'Oferta').getByRole('checkbox');
	await expect(icon).toHaveCSS('opacity', '0');
	await row(page, 'Oferta').hover();
	await expect(icon).toHaveCSS('opacity', '1');
	await icon.click();
	await box(page, 'Zdjęcie.jpg').click({ modifiers: ['Shift'] });
	await expect(bar(page)).toContainText('3 zaznaczone');

	const downloads: string[] = [];
	page.on('download', (download) => downloads.push(download.url()));
	await page.keyboard.press('p');
	await expect(page.getByRole('status')).toHaveText('Pobieranie: 3');
	await expect.poll(() => downloads.length).toBe(3);
	await expect(bar(page)).toHaveCount(0);

	await page.keyboard.press('Control+a');
	await expect(bar(page)).toContainText('4 zaznaczone');
	await page.getByRole('searchbox').focus();
	await page.keyboard.press('p');
	await expect(page.getByRole('searchbox')).toHaveValue('p');
	await expect(page).toHaveURL('/?szukaj=p');
	await page.getByRole('searchbox').fill('');
	await expect(page).toHaveURL('/');
	await row(page, 'Oferta').hover();
	await box(page, 'Oferta.pdf').click();
	await action(page, 'Szczegóły');
	await page.keyboard.press('Control+a');
	await page.keyboard.press('Escape');
	await expect(page.getByRole('dialog')).toHaveCount(0);
	await expect(bar(page)).toContainText('1 zaznaczony');
	await page.keyboard.press('Escape');
	await expect(bar(page)).toHaveCount(0);
	expect(downloads).toHaveLength(3);
});

test('menu wiersza działa bez zaznaczania i nie otwiera pliku', async ({ page }) => {
	await openApp(page, { entries });
	const menu = page.getByRole('button', { name: 'Działania: Oferta.pdf' });
	await menu.click();
	await expect(page.getByRole('menuitem')).toHaveText(['Pobierz', 'Udostępnij', 'Zmień nazwę', 'Przenieś', 'Szczegóły', 'Do kosza']);
	await page.keyboard.press('Escape');
	await expect(menu).toBeFocused();
	await page.getByRole('button', { name: 'Działania: Umowy' }).click();
	await expect(page.getByRole('menuitem').first()).toHaveText('Udostępnij');
	await page.keyboard.press('Escape');
	await expect(page).toHaveURL('/');
	await menu.click();
	await page.getByRole('menuitem', { name: 'Do kosza' }).click();
	await expect(row(page, 'Oferta')).toHaveCount(0);
	await page.getByRole('button', { name: 'Cofnij' }).click();
	await expect(row(page, 'Oferta')).toHaveCount(1);
	await expect(bar(page)).toHaveCount(0);
});

test('zmiana nazwy, szczegóły i kosz z cofnięciem', async ({ page }) => {
	await openApp(page, { entries });
	await box(page, 'Oferta.pdf').click();
	await action(page, 'Zmień nazwę');
	const field = page.getByRole('textbox', { name: 'Nazwa' });
	expect(await field.evaluate((input: HTMLInputElement) => input.value.slice(input.selectionStart!, input.selectionEnd!))).toBe('Oferta');
	await field.fill(' ');
	await expect(page.getByRole('button', { name: 'Zapisz' })).toBeDisabled();
	await field.fill('Plan.dwg');
	await field.press('Enter');
	await expect(page.getByRole('status')).toHaveText('Element o tej nazwie już istnieje.');
	await expect(row(page, 'Oferta')).toBeVisible();

	await box(page, 'Oferta.pdf').click();
	await action(page, 'Zmień nazwę');
	await field.fill('Oferta 2.pdf');
	await page.getByRole('button', { name: 'Zapisz' }).click();
	await expect(row(page, 'Oferta 2')).toBeVisible();

	await box(page, 'Oferta 2.pdf').click();
	await action(page, 'Szczegóły');
	await expect(page.getByRole('dialog')).toContainText('Miejsce przechowywania R2');
	await page.getByRole('button', { name: 'Zamknij', exact: true }).last().click();
	await action(page, 'Do kosza');
	await expect(row(page, 'Oferta 2')).toHaveCount(0);
	await expect(page.getByRole('status')).toContainText('W koszu: 1');
	await page.getByRole('button', { name: 'Cofnij' }).click();
	await expect(row(page, 'Oferta 2')).toBeVisible();
	await expect(page.getByRole('status')).toHaveText('Przywrócono');
});

test('w wynikach szukania folder zabiera swoją zawartość jednym poleceniem', async ({ page }) => {
	await openApp(page, {
		path: '/?szukaj=umow',
		entries: [folder('Umowy', { id: 'umowy' }), file('Umowa.pdf', { parentId: 'umowy' })]
	});
	await expect(row(page, 'Umowa.pdf')).toBeVisible();
	await box(page, 'Umowa.pdf').click();
	await box(page, 'Umowy').click();
	const request = page.waitForRequest(/BulkTrashEntries$/);
	await action(page, 'Do kosza');
	expect((await request).postDataJSON().items).toHaveLength(1);
});

test('zaznaczenie znika po wejściu do folderu', async ({ page, isMobile }) => {
	test.skip(isMobile, 'na telefonie dotknięcie folderu wtedy zaznacza');
	await openApp(page, { entries });
	await box(page, 'Plan.dwg').click();
	await page.getByRole('main').getByRole('link', { name: 'Umowy' }).click();
	await expect(page).toHaveURL('/?folder=Umowy');
	await page.goBack();
	await expect(row(page, 'Plan')).toBeVisible();
	await expect(bar(page)).toHaveCount(0);
});

test('telefon: przytrzymanie zaznacza, przewijanie nie, a potem dotknięcie przełącza', async ({ page, isMobile, context }) => {
	test.skip(!isMobile, 'gesty telefonu');
	await openApp(page, { entries: [folder('Umowy'), ...Array.from({ length: 30 }, (_, index) => file(`Plik ${index}.pdf`))] });
	const target = (await row(page, 'Umowy').boundingBox())!;
	const cdp = await context.newCDPSession(page);
	const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', y = 0) =>
		cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: target.x + 150, y }] });
	const middle = target.y + target.height / 2;

	await touch('touchStart', middle);
	for (let step = 1; step <= 6; step++) await touch('touchMove', middle - step * 15);
	await page.waitForTimeout(700);
	await touch('touchEnd');
	await expect(bar(page)).toHaveCount(0);
	await page.evaluate(() => scrollTo(0, 0));

	await touch('touchStart', middle);
	await expect(bar(page)).toContainText('1 zaznaczony');
	await touch('touchEnd');
	await page.waitForTimeout(100);
	await expect(page).toHaveURL('/');
	await expect(bar(page)).toContainText('1 zaznaczony');

	await page.getByText('Plik 1', { exact: true }).tap();
	await expect(bar(page)).toContainText('2 zaznaczone');
	await page.getByRole('main').getByRole('link', { name: 'Umowy' }).tap();
	await expect(bar(page)).toContainText('1 zaznaczony');
	await expect(page).toHaveURL('/');
});

test('pasek mieści się przy 320 px i nie zasłania ostatniego wiersza', async ({ page, isMobile }) => {
	test.skip(!isMobile, 'układ telefonu');
	await page.setViewportSize({ width: 320, height: 640 });
	await openApp(page, { entries: Array.from({ length: 30 }, (_, index) => file(`Plik ${10 + index}.pdf`)) });
	await box(page, 'Plik 10.pdf').click();
	await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
	const [tools, last] = [await bar(page).boundingBox(), await row(page, 'Plik 39').boundingBox()];
	expect(last!.y + last!.height).toBeLessThanOrEqual(tools!.y);
	expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});
