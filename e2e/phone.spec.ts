import { expect, test, type Locator } from 'playwright/test';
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
	const details = page.getByText('5,4 MB, 2 gru');
	const sizes = () =>
		Promise.all([title, details].map((item) => item.evaluate((element) => parseFloat(getComputedStyle(element).fontSize))));
	await expect(details).toBeVisible();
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

test('przyciski górnego paska stoją w połowie jego wysokości, także przy szukaniu', async ({ page }) => {
	await openApp(page, { entries: [file('Oferta.pdf')] });
	const header = page.getByRole('banner');
	const offset = async (name: string) => {
		const bar = (await header.boundingBox())!;
		const button = (await header.getByRole('button', { name }).boundingBox())!;
		return Math.abs(button.y + button.height / 2 - (bar.y + bar.height / 2));
	};
	await expect(header.getByRole('button', { name: 'Otwórz menu' })).toBeVisible();
	expect(await offset('Otwórz menu')).toBeLessThan(1);
	expect(await offset('Szukaj')).toBeLessThan(1);
	await header.getByRole('button', { name: 'Szukaj' }).click();
	expect(await offset('Zamknij szukanie')).toBeLessThan(1);
});

test('nazwa w górnym pasku stoi wszędzie na tej samej wysokości', async ({ page, context, request }) => {
	const middle = async (item: Locator) => {
		const { y, height } = (await item.boundingBox())!;
		return y + height / 2;
	};
	const header = page.getByRole('banner');
	await openApp(page, { entries: [folder('Umowy', { id: 'u' }), file('Oferta.pdf')] });
	const files = await middle(header.getByRole('heading', { name: 'Pliki wspólne' }));
	await header.getByRole('button', { name: 'Otwórz menu' }).click();
	expect(await middle(header.getByText('Chmura Blokserwis'))).toBeCloseTo(files, 0);
	for (const name of ['Kosz', 'Ustawienia']) {
		await header.getByRole('link', { name }).click();
		expect(await middle(header.getByRole('heading', { name }))).toBeCloseTo(files, 0);
		await header.getByRole('button', { name: 'Otwórz menu' }).click();
	}

	const signIn = await context.newPage();
	await openApp(signIn, { signedIn: false });
	expect(await middle(signIn.getByRole('banner').getByText('Chmura Blokserwis'))).toBeCloseTo(files, 0);

	const address = `naglowek-${crypto.randomUUID().slice(0, 8)}`;
	await request.put(`http://localhost:8787/test/${address}`, { data: { root: { id: 'k', name: 'Zdjęcia', children: [] } } });
	const client = await context.newPage();
	await client.goto(`/s/${address}`);
	expect(await middle(client.getByRole('banner').getByText('Chmura Blokserwis'))).toBeCloseTo(files, 0);
});

test('okno na dole ekranu ma dolne rogi ostrzejsze niż górne', async ({ page }) => {
	await openApp(page, { entries: [folder('Umowy')] });
	await page.getByRole('button', { name: 'Działania: Umowy' }).click();
	await page.getByRole('menuitem', { name: 'Zmień nazwę' }).click();
	const corners = await page.getByRole('dialog').evaluate((element) => {
		const { borderTopLeftRadius, borderTopRightRadius, borderBottomLeftRadius, borderBottomRightRadius } = getComputedStyle(element);
		return [borderTopLeftRadius, borderTopRightRadius, borderBottomRightRadius, borderBottomLeftRadius];
	});
	expect(corners).toEqual(['34px', '34px', '20px', '20px']);
});

// The gesture belongs to the browser and cannot be played here, so only the setting is checked.
test('pociągnięcie w dół nie odświeża strony', async ({ page }) => {
	await openApp(page, { entries: [file('Oferta.pdf')] });
	await expect(page.locator('html')).toHaveCSS('overscroll-behavior-y', 'contain');
});

test('przejście z folderu do kosza zmienia nagłówek', async ({ page }) => {
	await openApp(page, { path: '/?folder=u', entries: [folder('Umowy', { id: 'u' })] });
	const header = page.getByRole('banner');
	await expect(header.getByRole('link', { name: 'Wróć do: Pliki wspólne' })).toBeVisible();
	await header.getByRole('button', { name: 'Otwórz menu' }).click();
	await header.getByRole('link', { name: 'Kosz' }).click();
	await expect(header.getByRole('heading', { name: 'Kosz' })).toBeVisible();
	await expect(header.getByRole('link', { name: /Wróć do/ })).toHaveCount(0);
});
