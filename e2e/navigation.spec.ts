import { expect, test, type Page } from 'playwright/test';
import { file, folder, openApp } from './support/app.js';

const entries = [folder('Oferty'), folder('Umowy'), file('plan.pdf'), file('oferta.pdf', { parentId: 'Oferty' })];
const row = (page: Page, name: string) => page.getByRole('main').getByText(name, { exact: true });
const loading = (page: Page) => page.getByRole('main').getByRole('status');

/** Notes every moment when the page showed that something loads. */
async function watchLoading(page: Page): Promise<() => Promise<boolean>> {
	await page.evaluate(() => {
		const state = { seen: false };
		Object.assign(window, { loadingSeen: state });
		new MutationObserver(() => {
			if (document.querySelector('main [role=status]')) state.seen = true;
		}).observe(document.body, { childList: true, subtree: true });
	});
	return () => page.evaluate(() => (window as unknown as { loadingSeen: { seen: boolean } }).loadingSeen.seen);
}

test('otwarte wcześniej widoki wracają bez wczytywania i bez przeładowania strony', async ({ page }) => {
	await openApp(page, { entries, delay: () => 150 });
	await row(page, 'Oferty').click();
	await expect(row(page, 'oferta')).toBeVisible();

	const seen = await watchLoading(page);
	await page.goBack();
	await expect(row(page, 'Umowy')).toBeVisible();
	await row(page, 'Oferty').click();
	await expect(row(page, 'oferta')).toBeVisible();
	// A reload would have taken the note away.
	expect(await seen()).toBe(false);
});

test('wskazany folder wczytuje się przed kliknięciem', async ({ page, isMobile }) => {
	test.skip(isMobile, 'Telefon nie ma wskaźnika.');
	await openApp(page, { entries, delay: (method) => (method === 'ListEntries' ? 300 : 0) });
	await expect(row(page, 'Oferty')).toBeVisible();
	const seen = await watchLoading(page);
	const answer = page.waitForResponse((response) => response.request().postData()?.includes('"parentId":"Oferty"') ?? false);
	await row(page, 'Oferty').hover();
	await answer;
	await row(page, 'Oferty').click();
	await expect(row(page, 'oferta')).toBeVisible();
	expect(await seen()).toBe(false);
});

test('nazwa folderu jest widoczna, zanim wczytają się pliki', async ({ page }) => {
	await openApp(page, { entries, delay: (method, body) => (body.parentId || method === 'GetEntry' ? 1500 : 0) });
	await row(page, 'Oferty').click();
	await expect(page.getByRole('heading', { level: 1, name: 'Oferty' })).toBeVisible();
	await expect(loading(page)).toHaveText('Wczytuję pliki…');
	await expect(row(page, 'oferta')).toBeVisible();
});

test('lista po wczytaniu staje dokładnie tam, gdzie jej szkielet', async ({ page }) => {
	await openApp(page, { entries, trash: { 'plan.pdf': {} }, delay: (method) => (/^List(Entries|Trash)$/.test(method) ? 1200 : 0) });
	for (const [path, first] of [['/', 'main tbody tr:nth-child(2)'], ['/trash', 'main ul > li']]) {
		await page.goto(path);
		await expect(loading(page)).toBeAttached();
		const shape = (await loading(page).locator('[aria-hidden] > div').nth(1).boundingBox())!;
		const loaded = page.locator(first).first();
		await expect(loaded).toBeVisible();
		const real = (await loaded.boundingBox())!;
		expect(Math.abs(real.y - shape.y), path).toBeLessThanOrEqual(1);
		expect(Math.abs(real.height - shape.height), path).toBeLessThanOrEqual(1);
	}
});

test('przeniesiony plik jest od razu w folderze otwartym wcześniej', async ({ page }) => {
	await openApp(page, { entries });
	await row(page, 'Oferty').click();
	await expect(row(page, 'oferta')).toBeVisible();
	await page.goBack();
	await page.getByRole('checkbox', { name: 'Zaznacz: plan.pdf' }).check({ force: true });
	await page.getByRole('button', { name: 'Więcej działań' }).click();
	await page.getByRole('menuitem', { name: 'Przenieś' }).click();
	const dialog = page.getByRole('dialog');
	await dialog.getByRole('button', { name: 'Oferty' }).click();
	await dialog.getByRole('button', { name: 'Przenieś tutaj' }).click();
	await expect(row(page, 'plan')).toHaveCount(0);
	await row(page, 'Oferty').click();
	await expect(row(page, 'plan')).toBeVisible();
});
