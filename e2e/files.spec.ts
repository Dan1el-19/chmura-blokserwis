import { expect, test, type Page } from 'playwright/test';
import { file, folder, openApp } from './support/app.js';

const many = Array.from({ length: 120 }, (_, index) =>
	file(`Plik ${String(index).padStart(3, '0')}.pdf`, { modifiedAt: new Date(Date.UTC(2026, 10, 1) - index * 60_000) })
);

/** The field is always visible on the desktop and behind a button on the phone. */
async function openSearch(page: Page) {
	const opener = page.getByRole('button', { name: 'Szukaj', exact: true });
	const field = page.getByRole('searchbox');
	// `isVisible` does not wait, so the page has to be there first.
	await expect(opener.or(field)).toBeVisible();
	if (await opener.isVisible()) await opener.click();
	return field;
}

test('szukanie obejmuje otwarty folder z podfolderami i pokazuje, gdzie leży wynik', async ({ page }) => {
	await openApp(page, {
		entries: [
			folder('Umowy', { id: 'umowy' }),
			folder('Aneksy', { id: 'aneksy', parentId: 'umowy' }),
			file('Projekt aneksu.pdf', { parentId: 'aneksy' }),
			file('Projekt ogólny.pdf')
		]
	});
	const field = await openSearch(page);
	await expect(field).toHaveAttribute('placeholder', 'Szukaj w plikach wspólnych');
	await field.fill('projekt');
	await expect(page).toHaveURL('/?szukaj=projekt');
	await expect(page.getByRole('row', { name: 'Projekt ogólny' })).toContainText('Pliki wspólne');
	await expect(page.getByRole('row', { name: 'Projekt aneksu' })).toContainText('Aneksy');

	await field.fill('');
	await page.getByRole('main').getByRole('link', { name: 'Umowy' }).click();
	await expect(page).toHaveURL('/?folder=umowy');
	const inside = await openSearch(page);
	await expect(inside).toHaveAttribute('placeholder', 'Szukaj w tym folderze');
	await inside.fill('projekt');
	await expect(page.getByRole('row', { name: 'Projekt aneksu' })).toBeVisible();
	await expect(page.getByRole('row', { name: 'Projekt ogólny' })).toHaveCount(0);
	await inside.fill('nie ma');
	await expect(page.getByText('Nie ma tu takiego pliku. Wpisz krótszy fragment nazwy.')).toBeVisible();
});

test('Wstecz z folderu znalezionego w szukaniu wraca do wyników', async ({ page }) => {
	await openApp(page, { path: '/personal', entries: [folder('Umowy', { id: 'umowy', spaceId: 'personal' })] });
	const field = await openSearch(page);
	await expect(field).toHaveAttribute('placeholder', 'Szukaj w plikach prywatnych');
	await field.fill('umo');
	await expect(page).toHaveURL('/personal?szukaj=umo');
	await page.getByRole('main').getByRole('link', { name: 'Umowy' }).click();
	await expect(page).toHaveURL('/personal?folder=umowy');
	await page.goBack();
	await expect(page).toHaveURL('/personal?szukaj=umo');
	await expect(page.getByRole('searchbox')).toHaveValue('umo');
	await expect(page.getByRole('main').getByRole('link', { name: 'Umowy' })).toBeVisible();
});

test('na ekranie zostaje wynik ostatniego tekstu', async ({ page }) => {
	await openApp(page, {
		entries: [file('Projekt.pdf'), file('Protokół.pdf')],
		delay: (method, body) => (method === 'SearchEntries' && body.query === 'pro' ? 1200 : 0)
	});
	const field = await openSearch(page);
	const slow = page.waitForRequest((request) => request.postData()?.includes('"pro"') ?? false);
	await field.fill('pro');
	await slow;
	await field.fill('projekt');
	await expect(page.getByRole('row', { name: 'Protokół' })).toHaveCount(0);
	await expect(page.getByRole('row', { name: 'Projekt' })).toBeVisible();
	await page.waitForTimeout(1400);
	await expect(page.getByRole('row', { name: 'Protokół' })).toHaveCount(0);
});

test('sortowanie i rodzaj plików zostają po odświeżeniu', async ({ page }) => {
	await openApp(page, {
		entries: [
			file('B.pdf', { modifiedAt: '2026-10-02T10:00:00Z' }),
			file('A.pdf', { modifiedAt: '2026-10-01T10:00:00Z' }),
			file('C.jpg', { modifiedAt: '2026-10-03T10:00:00Z' })
		]
	});
	const names = () => page.locator('tbody tr [title]').evaluateAll((cells) => cells.map((cell) => cell.getAttribute('title')));
	await expect.poll(names).toEqual(['C.jpg', 'B.pdf', 'A.pdf']);
	const menu = page.getByRole('button', { name: 'Sortowanie i rodzaj plików' });
	await menu.click();
	await page.getByRole('menuitemradio', { name: 'Nazwa' }).click();
	await expect.poll(names).toEqual(['A.pdf', 'B.pdf', 'C.jpg']);
	await menu.click();
	await page.getByRole('menuitemradio', { name: 'PDF' }).click();
	await expect.poll(names).toEqual(['A.pdf', 'B.pdf']);
	await expect(menu).toHaveText('Nazwa, PDF');
	await page.reload();
	await expect.poll(names).toEqual(['A.pdf', 'B.pdf']);
});

test('nagłówek kolumny sortuje i odwraca kierunek', async ({ page, isMobile }) => {
	test.skip(isMobile, 'Telefon nie ma nagłówków kolumn.');
	await openApp(page, { entries: [file('Mały.pdf', { sizeBytes: '1' }), file('Duży.pdf', { sizeBytes: '900' })] });
	const column = page.getByRole('columnheader', { name: 'Rozmiar' });
	await column.getByRole('button').click();
	await expect(column).toHaveAttribute('aria-sort', 'descending');
	await expect(page.locator('tbody tr [title]').first()).toHaveAttribute('title', 'Duży.pdf');
	await column.getByRole('button').click();
	await expect(column).toHaveAttribute('aria-sort', 'ascending');
	await expect(page.locator('tbody tr [title]').first()).toHaveAttribute('title', 'Mały.pdf');
});

test('długa lista doczytuje się sama, a Wstecz wraca w to samo miejsce', async ({ page }) => {
	await openApp(page, { entries: [...many, folder('Zdjęcia', { id: 'zdjecia' })] });
	const last = page.getByRole('row', { name: 'Plik 119' });
	await expect(async () => {
		await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
		await expect(last).toBeInViewport({ timeout: 300 });
	}).toPass();
	const before = await page.evaluate(() => scrollY);
	await page.evaluate(() => {
		// A link far down the list, without scrolling back to the folder at the top.
		document.querySelector<HTMLAnchorElement>('main a[href="/?folder=zdjecia"]')!.click();
	});
	await expect(page.getByText('Ten folder jest pusty.')).toBeVisible();
	await page.goBack();
	await expect(last).toBeInViewport();
	expect(Math.abs((await page.evaluate(() => scrollY)) - before)).toBeLessThanOrEqual(5);
});
