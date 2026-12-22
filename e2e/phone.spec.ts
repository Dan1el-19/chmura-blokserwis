import { expect, test } from 'playwright/test';
import { file, folder, openApp } from './support/app.js';

test.beforeEach(({ isMobile }) => test.skip(!isMobile, 'układ telefonu'));

test('tytuł strony stoi w górnym pasku, a nazwa Chmury w menu', async ({ page }) => {
	await openApp(page, { entries: [folder('Umowy', { id: 'umowy' }), folder('Aneksy', { id: 'aneksy', parentId: 'umowy' })] });
	const header = page.getByRole('banner');
	const title = page.getByRole('heading', { level: 1 });
	await expect(header.getByRole('heading', { name: 'Pliki wspólne' })).toBeVisible();
	await expect(title).toHaveCount(1);
	await expect(page.getByText('Chmura Blokserwis')).toHaveCount(0);
	await header.getByRole('button', { name: 'Otwórz menu' }).click();
	await expect(header.getByText('Chmura Blokserwis')).toBeVisible();
	await header.getByRole('button', { name: 'Zamknij menu' }).click();

	await page.getByRole('main').getByRole('link', { name: 'Umowy' }).click();
	await page.getByRole('main').getByRole('link', { name: 'Aneksy' }).click();
	await expect(title).toHaveText('Aneksy');
	await header.getByRole('link', { name: 'Wróć do: Umowy' }).click();
	await expect(title).toHaveText('Umowy');
	await expect(page).toHaveURL('/?folder=umowy');
});

test('powiększony tekst telefonu powiększa też tytuł i opis pliku, a strona się nie rozjeżdża', async ({ page }) => {
	await openApp(page, { path: '/?folder=u', entries: [folder('Umowy z zarządcami', { id: 'u' }), file('Oferta.pdf', { parentId: 'u' })] });
	const title = page.getByRole('heading', { level: 1, name: 'Umowy' });
	const details = page.getByText('5,4 MB');
	const sizes = () =>
		Promise.all([title, details].map((item) => item.evaluate((element) => parseFloat(getComputedStyle(element).fontSize))));
	await expect(details.first()).toBeVisible();
	const before = await sizes();
	await page.addStyleTag({ content: 'html { font-size: 150% }' });
	expect(await sizes()).toEqual(before.map((size) => size * 1.5));
	expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
});

test('nagłówek grupy leży bliżej swoich plików niż poprzedniej grupy', async ({ page }) => {
	await openApp(page, { entries: [folder('Umowy'), file('Oferta.pdf')] });
	const heading = (await page.getByRole('heading', { name: 'Wcześniej' }).boundingBox())!;
	const above = (await page.getByRole('row', { name: 'Umowy' }).boundingBox())!;
	const name = (await page.getByText('Oferta', { exact: true }).boundingBox())!;
	expect(heading.y - (above.y + above.height)).toBeGreaterThan(name.y - (heading.y + heading.height));
});
