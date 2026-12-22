import { expect, test } from 'playwright/test';
import { file, folder, openApp } from './support/app.js';

test('główny adres pokazuje nowy interfejs, a stare adresy do niego prowadzą', async ({ page }) => {
	await openApp(page);
	await expect(page.getByRole('heading', { name: 'Pliki wspólne' })).toBeVisible();
	const fonts = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--font-mono'));
	expect(fonts).not.toContain('JetBrains Mono');
	for (const [from, to] of [['/main?folder=abc', '/?folder=abc'], ['/shares', '/']]) {
		const response = await page.request.get(from, { maxRedirects: 0 });
		expect([response.status(), response.headers().location]).toEqual([308, to]);
	}
});

test('menu na telefonie otwiera się, zamyka i nie zostaje po powrocie', async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 800 });
	await openApp(page);
	const opener = page.getByRole('button', { name: 'Otwórz menu' });
	const menu = page.getByRole('navigation', { name: 'Główna nawigacja' });

	await opener.click();
	await expect(menu.getByRole('link', { name: 'Pliki wspólne' })).toBeFocused();
	for (const link of await menu.getByRole('link').all()) {
		expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
	}
	await page.keyboard.press('Escape');
	await expect(menu).toHaveCount(0);
	await expect(opener).toBeFocused();

	await opener.click();
	await menu.getByRole('link', { name: 'Pliki prywatne' }).click();
	await expect(page).toHaveURL('/personal');
	await expect(menu).toHaveCount(0);

	await opener.click();
	await expect(menu).toBeVisible();
	await page.goBack();
	await expect(page).toHaveURL('/');
	await expect(menu).toHaveCount(0);
});

test('kosz i ustawienia są w nawigacji, a lupa tylko przy plikach', async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 800 });
	await openApp(page);
	const menu = page.getByRole('navigation', { name: 'Główna nawigacja' });
	const search = page.getByRole('button', { name: 'Szukaj', exact: true });
	await expect(search).toBeVisible();

	await page.getByRole('button', { name: 'Otwórz menu' }).click();
	await menu.getByRole('link', { name: 'Kosz' }).click();
	await expect(page).toHaveURL('/trash');
	await expect(page.getByRole('heading', { level: 1, name: 'Kosz' })).toBeVisible();
	await expect(search).toHaveCount(0);
	await page.getByRole('radio', { name: 'Pliki prywatne' }).check({ force: true });
	await expect(page).toHaveURL('/trash?pliki=prywatne');
	await page.reload();
	await expect(page.getByRole('radio', { name: 'Pliki prywatne' })).toBeChecked();

	await page.getByRole('button', { name: 'Otwórz menu' }).click();
	await page.getByRole('link', { name: 'Ustawienia' }).click();
	await expect(page).toHaveURL('/settings');
	await expect(page.getByRole('heading', { level: 1, name: 'Ustawienia' })).toBeVisible();
	await expect(search).toHaveCount(0);
});

for (const colorScheme of ['light', 'dark'] as const) {
	for (const width of [320, 390, 1440]) {
		test(`długa nazwa nie rozpycha listy: ${width}, ${colorScheme}`, async ({ page }) => {
			await page.emulateMedia({ colorScheme });
			await page.setViewportSize({ width, height: 800 });
			await openApp(page, {
				entries: [folder('Umowy'), file('BardzoDługaNazwaBezSpacji'.repeat(8) + '.dwg')]
			});
			await expect(page.getByText('.dwg', { exact: true })).toBeInViewport();
			expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
		});
	}
}

test('folder ma własny adres, działa Wstecz i klawiatura', async ({ page }) => {
	await openApp(page, {
		entries: [folder('Umowy', { id: 'umowy' }), file('Aneks.pdf', { parentId: 'umowy' })]
	});
	const link = page.getByRole('main').getByRole('link', { name: 'Umowy' });
	await link.click();
	await expect(page).toHaveURL('/?folder=umowy');
	await expect(page.getByRole('heading', { level: 1, name: 'Umowy' })).toBeVisible();
	await expect(page.getByText('Aneks', { exact: true })).toBeVisible();
	await page.goBack();
	await expect(page).toHaveURL('/');

	await expect(link).toBeVisible();
	await page.getByRole('main').focus();
	await expect(async () => {
		await page.keyboard.press('Tab');
		await expect(link).toBeFocused({ timeout: 50 });
	}).toPass();
	await page.keyboard.press('Enter');
	await expect(page).toHaveURL('/?folder=umowy');
});
