import { expect, test } from 'playwright/test';
import { openApp } from './support/app.js';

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
