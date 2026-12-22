import { expect, test, type Page } from 'playwright/test';
import { file, folder, openApp, share } from './support/app.js';

declare global {
	interface Window {
		copied?: string;
	}
}

/** Keeps what the page copies, because browsers differ in who may read the clipboard. */
async function fakeClipboard(page: Page, allowed = true): Promise<void> {
	await page.addInitScript((allowed) => {
		const clipboard = {
			async write([item]: ClipboardItem[]) {
				if (!allowed) throw new DOMException('', 'NotAllowedError');
				window.copied = await (await item.getType('text/plain')).text();
			}
		};
		Object.defineProperty(navigator, 'clipboard', { value: clipboard });
	}, allowed);
}

const copied = (page: Page) => page.evaluate(() => window.copied?.replace(location.origin, ''));
const box = (page: Page) => page.getByRole('dialog', { name: 'Udostępnij' });
const offer = file('Oferta.pdf', { id: 'oferta' });

/** Opens the window from the selection, which works the same on both layouts. */
async function openBox(page: Page, name: string): Promise<void> {
	await page.getByRole('checkbox', { name: `Zaznacz: ${name}` }).check({ force: true });
	await page.getByRole('toolbar').getByRole('button', { name: 'Udostępnij' }).click();
	await expect(box(page)).toBeVisible();
}

/** The link button of a row; each layout shows its own. */
const cell = (page: Page, name: string) =>
	page.getByRole('button', { name: new RegExp(`^Link do: ${name}`) }).filter({ visible: true });

test('tworzy link i kopiuje jego adres', async ({ page }) => {
	await fakeClipboard(page);
	await openApp(page, { entries: [offer] });
	await openBox(page, 'Oferta.pdf');
	await box(page).getByRole('button', { name: 'Utwórz i skopiuj link' }).click();
	await expect(page.getByText('Utworzono i skopiowano link')).toBeVisible();
	expect(await copied(page)).toMatch(/^\/s\/oferta-[a-z2-9]{8}$/);
	await expect(box(page).getByText('bez pobrań, bez ograniczeń')).toBeVisible();
	await expect(box(page).getByRole('button', { name: 'Kopiuj' })).toBeFocused();

	await box(page).getByRole('button', { name: 'Więcej działań' }).click();
	await page.getByRole('menuitem', { name: 'Kopiuj adres pobierania' }).click();
	await expect(page.getByText('Skopiowano adres pobierania')).toBeVisible();
	expect(await copied(page)).toMatch(/^\/s\/oferta-[a-z2-9]{8}\/download$/);
	await box(page).getByRole('button', { name: 'Zamknij' }).click();
	await expect(cell(page, 'Oferta.pdf')).toBeVisible();
	await cell(page, 'Oferta.pdf').click();
	await expect(box(page).getByRole('button', { name: 'Kopiuj' })).toBeVisible();
});

test('bez dostępu do schowka zostaje adres do ręcznego skopiowania', async ({ page }) => {
	await fakeClipboard(page, false);
	await openApp(page, { entries: [offer] });
	await openBox(page, 'Oferta.pdf');
	await box(page).getByRole('button', { name: 'Utwórz i skopiuj link' }).click();
	await expect(page.getByText('Utworzono link', { exact: true })).toBeVisible();
	await expect(box(page).getByText('/s/oferta-')).toBeVisible();
	await box(page).getByRole('button', { name: 'Kopiuj' }).click();
	await expect(box(page).getByRole('alert')).toContainText('nie pozwoliła');
});

test('nowy link od razu dostaje wybrane ograniczenia', async ({ page }) => {
	await fakeClipboard(page);
	await openApp(page, { entries: [offer] });
	await openBox(page, 'Oferta.pdf');
	await box(page).getByRole('button', { name: 'Opcje' }).click();
	await box(page).getByLabel('Limit pobrań').fill('0');
	await box(page).getByRole('button', { name: 'Utwórz i skopiuj link' }).click();
	await expect(box(page).getByText('Wpisz liczbę całkowitą większą od zera.')).toBeVisible();
	await box(page).getByLabel('Limit pobrań').fill('10');
	await box(page).getByLabel('Hasło', { exact: true }).fill('tajne');
	await box(page).getByLabel('Własny adres').fill('Moja-Oferta');
	await box(page).getByRole('button', { name: 'Utwórz i skopiuj link' }).click();
	await expect(box(page).getByText('bez pobrań, hasło, do 10 pobrań')).toBeVisible();
	expect(await copied(page)).toBe('/s/moja-oferta');
});

test('zmienia, wyłącza i usuwa link', async ({ page }) => {
	const requests: Record<string, unknown>[] = [];
	page.on('request', (request) => {
		if (request.method() === 'POST' && request.url().endsWith('/UpdateShare')) requests.push(request.postDataJSON());
	});
	await openApp(page, {
		entries: [offer, file('Inny.pdf')],
		shares: [share('oferta', { downloadCount: '3', hasPassword: true }), share('Inny.pdf', { address: 'zajety' })]
	});
	await cell(page, 'Oferta.pdf').click();
	await expect(box(page).getByText('3 pobrania, hasło')).toBeVisible();
	await box(page).getByRole('button', { name: 'Opcje' }).click();
	const save = box(page).getByRole('button', { name: 'Zapisz' });
	await expect(save).toHaveCount(0);
	await expect(box(page).getByLabel('Hasło', { exact: true })).toHaveAttribute('placeholder', 'Ustawione');

	await box(page).getByLabel('Własny adres').fill('zajety');
	await expect(box(page).getByText('Stary adres przestanie działać.')).toBeVisible();
	await save.click();
	await expect(box(page).getByRole('alert')).toHaveText('Ten adres jest zajęty. Wpisz inny.');
	await expect(box(page).getByLabel('Własny adres')).toHaveValue('zajety');
	await box(page).getByLabel('Własny adres').fill('oferta-dla-klienta');
	await save.click();
	await expect(page.getByText('Zapisano')).toBeVisible();
	await expect(box(page).getByText('/s/oferta-dla-klienta')).toBeVisible();

	await box(page).getByRole('button', { name: 'Opcje' }).click();
	await box(page).getByRole('button', { name: 'Usuń hasło' }).click();
	await save.click();
	await expect(box(page).getByText('3 pobrania, bez ograniczeń')).toBeVisible();
	expect(requests.map((request) => request.updateMask)).toEqual(['slug', 'slug', 'password']);
	expect(requests[2].password).toBe('');

	const menu = box(page).getByRole('button', { name: 'Więcej działań' });
	await menu.click();
	await expect(page.getByRole('menuitem', { name: 'Usuń starsze linki' })).toHaveCount(0);
	await page.getByRole('menuitem', { name: 'Wyłącz link' }).click();
	await expect(box(page).getByText('Wyłączony, 3 pobrania')).toBeVisible();
	await menu.click();
	await expect(page.getByRole('menuitem', { name: 'Włącz link' })).toBeVisible();
	await page.getByRole('menuitem', { name: 'Usuń link' }).click();
	await expect(box(page).getByText('Usunąć link? Osoby, które go mają, stracą dostęp.')).toBeVisible();
	await box(page).getByRole('button', { name: 'Anuluj' }).click();
	await menu.click();
	await page.getByRole('menuitem', { name: 'Usuń link' }).click();
	await box(page).getByRole('button', { name: 'Usuń link' }).click();
	await expect(page.getByText('Usunięto link')).toBeVisible();
	await expect(box(page)).toHaveCount(0);
	await expect(cell(page, 'Oferta.pdf')).toHaveCount(0);
});

test('usuwa starsze linki, a najnowszy zostawia', async ({ page }) => {
	await openApp(page, {
		entries: [folder('Umowy', { id: 'umowy' })],
		shares: ['nowy', 'stary', 'starszy'].map((id) => share('umowy', { id, address: id }))
	});
	await openBox(page, 'Umowy');
	await box(page).getByRole('button', { name: 'Więcej działań' }).click();
	await expect(page.getByRole('menuitem', { name: 'Kopiuj adres pobierania' })).toHaveCount(0);
	await page.getByRole('menuitem', { name: 'Usuń starsze linki' }).click();
	await box(page).getByRole('button', { name: 'Usuń starsze linki' }).click();
	await expect(page.getByText('Usunięto linki: 2')).toBeVisible();
	await expect(box(page).getByText('/s/nowy')).toBeVisible();
});

test('zmiana cudzej wersji linku pokazuje aktualne wartości, a martwy link można zastąpić', async ({ page }) => {
	await fakeClipboard(page);
	let dead = false;
	let limit = '5';
	await openApp(page, {
		entries: [offer],
		answer: (method) => {
			if (method === 'ListSpaceShares' && !dead) {
				const result = { shares: [share('oferta', { maxDownloads: limit, revision: Number(limit) })] };
				limit = '7';
				return result;
			}
		},
		shares: [share('oferta', { maxDownloads: '7', revision: 7 })]
	});
	await cell(page, 'Oferta.pdf').click();
	await box(page).getByRole('button', { name: 'Opcje' }).click();
	const field = box(page).getByLabel('Limit pobrań');
	await expect(field).toHaveValue('5');
	await field.fill('20');
	await box(page).getByRole('button', { name: 'Zapisz' }).click();
	await expect(box(page).getByRole('alert')).toContainText('Ktoś zmienił ten link');
	await expect(field).toHaveValue('7');

	dead = true;
	await page.route('**/UpdateShare', (route) =>
		route.fulfill({
			status: 409,
			headers: { 'access-control-allow-origin': '*' },
			contentType: 'application/json',
			body: JSON.stringify({ code: 'aborted', message: 'REVISION_CONFLICT' })
		})
	);
	await field.fill('20');
	await box(page).getByRole('button', { name: 'Zapisz' }).click();
	await expect(box(page).getByText('Tego linku nie da się już zmienić.')).toBeVisible();
	await box(page).getByRole('button', { name: 'Utwórz nowy link' }).click();
	await box(page).getByRole('button', { name: 'Utwórz i skopiuj link' }).click();
	await expect(page.getByText('Utworzono i skopiowano link')).toBeVisible();
});

test('skrót U otwiera okno z listy, a w polu szukania pisze literę', async ({ page, isMobile }) => {
	test.skip(isMobile, 'Skróty są dla klawiatury.');
	await openApp(page, { entries: [offer] });
	await page.getByRole('checkbox', { name: 'Zaznacz: Oferta.pdf' }).check({ force: true });
	const search = page.getByRole('searchbox');
	await search.press('u');
	await expect(search).toHaveValue('u');
	await expect(page).toHaveURL('/?szukaj=u');
	await expect(box(page)).toHaveCount(0);
	await search.fill('');
	await expect(page).toHaveURL('/');
	await page.getByRole('checkbox', { name: 'Zaznacz: Oferta.pdf' }).check({ force: true });
	await page.keyboard.press('u');
	await expect(box(page)).toBeVisible();
});

test('gdy linki się nie wczytają, pliki działają, a okno pozwala spróbować ponownie', async ({ page }) => {
	let broken = true;
	await openApp(page, { entries: [offer], shares: [share('oferta')] });
	await page.route('**/ListSpaceShares', (route) =>
		broken
			? route.fulfill({ status: 403, headers: { 'access-control-allow-origin': '*' }, contentType: 'application/json', body: '{"code":"permission_denied"}' })
			: route.fallback()
	);
	await page.reload();
	await openBox(page, 'Oferta.pdf');
	await expect(box(page).getByRole('button', { name: 'Utwórz i skopiuj link' })).toHaveCount(0);
	broken = false;
	await box(page).getByRole('button', { name: 'Spróbuj ponownie' }).click();
	await expect(box(page).getByText('/s/oferta-k7f3q9x2')).toBeVisible();
});
