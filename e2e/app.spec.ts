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
