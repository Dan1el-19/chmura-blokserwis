import { expect, test, type BrowserContext, type Page } from 'playwright/test';
import { file, openApp } from './support/app.js';

const radio = (page: Page, name: string) => page.getByRole('radio', { name });
/** The choice of place stands in the storage card, which only an administrator sees. */
const openStorage = async (page: Page) => {
	const settings = {
		revision: '1',
		maxUploadBytes: '100000000',
		r2LimitBytes: '1000000000',
		rustfsLimitBytes: '1000000000',
		r2MaxCapacityBytes: '1000000000',
		rustfsMaxCapacityBytes: '1000000000'
	};
	await openApp(page, {
		path: '/admin/magazyn',
		answer: (method) =>
			method === 'GetUploadLimits' ? { maxUploadBytes: '100000000', canManage: true } : method === 'GetStorageSettings' ? { settings } : undefined
	});
	// Loaded limits push the choice down, so the finger has to wait for them.
	await expect(page.getByRole('textbox').first()).toBeVisible();
	await page.getByRole('radiogroup').scrollIntoViewIfNeeded();
};
const marker = (page: Page) => page.getByRole('radiogroup').locator('[data-lift]');
const center = async (page: Page, name: string) => {
	const box = (await page.getByRole('radiogroup').locator('label', { hasText: name }).boundingBox())!;
	return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};
const markerCenter = async (page: Page) => {
	const box = (await marker(page).boundingBox())!;
	return box.x + box.width / 2;
};
const finger = async (page: Page, context: BrowserContext) => {
	const cdp = await context.newCDPSession(page);
	return (type: 'touchStart' | 'touchMove' | 'touchEnd', x = 0, y = 0) =>
		cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
};
/** Counts the messages about saving, so a second one for the same drag shows. */
const saved = (page: Page) => page.getByText('Zapisano', { exact: true });

test('zaznaczenie podnosi się, idzie za wskaźnikiem i zapisuje dopiero po puszczeniu', async ({ page }) => {
	await openStorage(page);
	await expect(marker(page)).toHaveAttribute('data-lift', '0.00');
	const [auto, last] = [await center(page, 'Auto'), await center(page, 'Direct')];

	await page.mouse.move(auto.x, auto.y);
	await page.mouse.down();
	await expect.poll(async () => Number(await marker(page).getAttribute('data-lift'))).toBeGreaterThan(0.9);
	await page.mouse.move(last.x - 10, last.y + 60, { steps: 8 });
	await expect.poll(async () => Math.abs((await markerCenter(page)) - last.x)).toBeLessThan(14);
	await expect(radio(page, 'Auto')).toBeChecked();
	await expect(saved(page)).toHaveCount(0);

	await page.mouse.up();
	await expect(radio(page, 'Direct')).toBeChecked();
	await expect(saved(page)).toHaveCount(1);
	await expect(marker(page)).toHaveAttribute('data-lift', '0.00');
	expect(Math.abs((await markerCenter(page)) - last.x)).toBeLessThan(1);

	await page.keyboard.press('ArrowLeft');
	await expect(radio(page, 'R2')).toBeChecked();
});

test('przy ograniczonym ruchu zaznaczenie tylko przeskakuje', async ({ page }) => {
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await openStorage(page);
	const [auto, last] = [await center(page, 'Auto'), await center(page, 'Direct')];
	await page.mouse.move(auto.x, auto.y);
	await page.mouse.down();
	await page.mouse.move(last.x, last.y, { steps: 4 });
	await expect(marker(page)).toHaveAttribute('data-lift', '0.00');
	expect(Math.abs((await markerCenter(page)) - last.x)).toBeLessThan(1);
	await page.mouse.up();
	await expect(radio(page, 'Direct')).toBeChecked();
});

test('telefon: palec w bok przeciąga zaznaczenie', async ({ page, isMobile, context }) => {
	test.skip(!isMobile, 'gesty telefonu');
	await openStorage(page);
	const [auto, last] = [await center(page, 'Auto'), await center(page, 'Direct')];
	const touch = await finger(page, context);

	await touch('touchStart', auto.x, auto.y);
	for (let step = 1; step <= 8; step++) await touch('touchMove', auto.x + ((last.x - auto.x) * step) / 8, auto.y);
	await expect(radio(page, 'Auto')).toBeChecked();
	await touch('touchEnd');
	await expect(radio(page, 'Direct')).toBeChecked();
	expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);

	await page.getByText('R2', { exact: true }).tap();
	await expect(radio(page, 'R2')).toBeChecked();
});

test('telefon: palec w pionie przewija stronę i nic nie wybiera', async ({ page, isMobile, context }) => {
	test.skip(!isMobile, 'gesty telefonu');
	const names = Array.from({ length: 30 }, (_, index) => `Plik ${index}.pdf`);
	await openApp(page, { path: '/trash', entries: names.map((name) => file(name)), trash: Object.fromEntries(names.map((name) => [name, {}])) });
	await expect(page.getByText('Plik 29')).toBeAttached();
	const start = await center(page, 'Pliki prywatne');
	const touch = await finger(page, context);
	await touch('touchStart', start.x, start.y);
	for (let step = 1; step <= 8; step++) await touch('touchMove', start.x, start.y - step * 12);
	await touch('touchEnd');
	await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(0);
	await expect(radio(page, 'Pliki prywatne')).not.toBeChecked();
	await expect(page).toHaveURL('/trash');
	await expect(marker(page)).toHaveAttribute('data-lift', '0.00');
});
