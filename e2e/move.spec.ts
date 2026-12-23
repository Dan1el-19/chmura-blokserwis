import { expect, test, type Page } from 'playwright/test';
import { file, folder, openApp } from './support/app.js';

const entries = [
	folder('Umowy', { id: 'umowy' }),
	folder('Aneksy', { id: 'aneksy', parentId: 'umowy' }),
	folder('Oferty', { id: 'oferty' }),
	file('Plan.dwg'),
	file('Rzut.dwg'),
	file('Opis.pdf'),
	file('Skan.pdf', { parentId: 'aneksy' })
];
const main = (page: Page) => page.getByRole('main');
const row = (page: Page, name: string) => page.getByRole('row', { name });
const status = (page: Page) => page.getByRole('status');
const box = (page: Page, name: string) => page.getByRole('checkbox', { name: `Zaznacz: ${name}` });
const move = async (page: Page) => {
	await page.getByRole('button', { name: 'Więcej działań' }).click();
	await page.getByRole('menuitem', { name: 'Przenieś' }).click();
	return page.getByRole('dialog', { name: 'Przenieś' });
};
const add = async (page: Page) => {
	await page.getByRole('button', { name: 'Dodaj' }).click();
	await page.getByRole('menuitem', { name: 'Nowy folder' }).click();
	return page.getByRole('dialog', { name: 'Nowy folder' });
};

test('przeciąganie na folder, ścieżkę, panel i drugą przestrzeń', async ({ page, isMobile }) => {
	test.skip(isMobile, 'przeciąganie jest tylko na komputerze');
	await openApp(page, { entries });
	await row(page, 'Plan').dragTo(row(page, 'Umowy'));
	await expect(status(page)).toHaveText('Przeniesiono do: Umowy');
	await expect(row(page, 'Plan')).toHaveCount(0);

	await box(page, 'Rzut.dwg').click();
	await box(page, 'Opis.pdf').click();
	await box(page, 'Oferty').click();
	const request = page.waitForRequest(/BulkMoveEntries$/);
	await row(page, 'Opis').dragTo(row(page, 'Umowy'));
	expect((await request).postDataJSON().items).toHaveLength(3);
	await expect(page.getByRole('toolbar')).toHaveCount(0);

	await main(page).getByRole('link', { name: 'Umowy' }).click();
	await row(page, 'Plan').dragTo(page.getByRole('navigation', { name: 'Ścieżka' }).getByRole('link', { name: 'Pliki wspólne' }));
	await expect(status(page)).toHaveText('Przeniesiono do: Pliki wspólne');
	// The rows below move up when it has faded.
	await expect(row(page, 'Plan')).toHaveCount(0);
	await row(page, 'Rzut').dragTo(page.getByRole('navigation', { name: 'Główna nawigacja' }).getByRole('link', { name: 'Pliki prywatne' }));
	await expect(status(page)).toHaveText('Przeniesiono do: Pliki prywatne');

	await page.goto('/?folder=aneksy');
	await expect(row(page, 'Skan')).toBeVisible();
	await row(page, 'Skan').dragTo(page.getByRole('navigation', { name: 'Foldery' }).getByRole('link', { name: 'Umowy' }));
	await expect(status(page)).toHaveText('Przeniesiono do: Umowy');
	await expect(page.locator('[data-over]')).toHaveCount(0);
});

test('przenoszenie oknem, także do drugiej przestrzeni', async ({ page }) => {
	await openApp(page, { entries });
	await box(page, 'Plan.dwg').click();
	await box(page, 'Oferty').click();
	let dialog = await move(page);
	const here = dialog.getByRole('button', { name: 'Przenieś tutaj' });
	await expect(here).toBeDisabled();
	await expect(dialog.getByRole('button', { name: 'Oferty' })).toHaveCount(0);
	await dialog.getByRole('button', { name: 'Umowy' }).click();
	await dialog.getByRole('button', { name: 'Aneksy' }).click();
	await expect(dialog.getByText('Nie ma tu folderów.')).toBeVisible();
	await dialog.getByRole('button', { name: 'Wróć do: Umowy' }).click();
	await here.click();
	await expect(status(page).first()).toHaveText('Przeniesiono do: Umowy');
	await expect(row(page, 'Plan')).toHaveCount(0);

	await main(page).getByRole('link', { name: 'Umowy' }).click();
	await box(page, 'Plan.dwg').click();
	dialog = await move(page);
	await expect(dialog.getByRole('heading', { name: 'Umowy' })).toBeVisible();
	await expect(dialog.getByRole('button', { name: 'Przenieś tutaj' })).toBeDisabled();
	await dialog.getByText('Pliki prywatne').click();
	await dialog.getByRole('button', { name: 'Przenieś tutaj' }).click();
	await expect(status(page).first()).toHaveText('Przeniesiono do: Pliki prywatne');
});

test('okno przenoszenia doczytuje długą listę folderów', async ({ page }) => {
	const many = Array.from({ length: 130 }, (_, index) => folder(`Folder ${String(index).padStart(3, '0')}`));
	await openApp(page, { entries: [...many, file('Plan.dwg')], path: '/?szukaj=plan' });
	await box(page, 'Plan.dwg').click();
	const dialog = await move(page);
	await expect(dialog.getByRole('listitem').first()).toBeVisible();
	await expect(async () => {
		await dialog.getByRole('listitem').last().scrollIntoViewIfNeeded();
		await expect(dialog.getByRole('listitem')).toHaveCount(130, { timeout: 300 });
	}).toPass();
	await expect(dialog.getByRole('status')).toHaveCount(0);
});

test('nowy folder pojawia się na liście, a zajęta nazwa zostawia okno z tekstem', async ({ page }) => {
	await openApp(page, { entries, path: '/?folder=umowy' });
	await expect(row(page, 'Aneksy')).toBeVisible();
	const dialog = await add(page);
	const field = dialog.getByRole('textbox', { name: 'Nazwa' });
	await expect(dialog.getByRole('button', { name: 'Utwórz' })).toBeDisabled();
	await field.fill('Aneksy');
	await field.press('Enter');
	await expect(dialog.getByRole('alert')).toHaveText('Element o tej nazwie już istnieje.');
	await expect(field).toHaveValue('Aneksy');
	await field.fill('Protokoły');
	await field.press('Enter');
	await expect(dialog).toHaveCount(0);
	await expect(status(page)).toHaveText('Utworzono: Protokoły');
	await expect(row(page, 'Protokoły')).toBeVisible();
});
