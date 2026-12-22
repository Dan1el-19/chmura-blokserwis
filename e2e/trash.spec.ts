import { expect, test, type Page } from 'playwright/test';
import { file, folder, openApp } from './support/app.js';

const inDays = (days: number) => new Date(Date.now() + days * 86_400_000 - 3_600_000).toISOString();
const row = (page: Page, name: string) => page.getByRole('list', { name: 'Pliki w koszu' }).getByRole('listitem').filter({ hasText: name });
const bar = (page: Page) => page.getByRole('toolbar');
const status = (page: Page) => page.getByRole('status');

test('pokazuje, ile dni zostało, skąd jest plik i kiedy kosz jest pusty', async ({ page }) => {
	await openApp(page, {
		path: '/trash',
		entries: [file('Plan.dwg', { parentId: 'umowy' }), file('Stary.pdf'), file('Prywatny.txt', { spaceId: 'personal' })],
		trash: { 'Plan.dwg': { purgeAt: inDays(29), parentNames: ['Umowy'] }, 'Stary.pdf': { purgeAt: inDays(1) }, 'Prywatny.txt': {} }
	});
	await expect(row(page, 'Plan.dwg')).toContainText('29 dni');
	await expect(row(page, 'Plan.dwg')).toContainText('Umowy');
	await expect(row(page, 'Stary.pdf')).toContainText('1 dzień');
	await expect(page.getByText('1 dzień')).toHaveCSS('font-weight', '600');
	await row(page, 'Plan.dwg').click();
	await expect(bar(page)).toContainText('1 zaznaczony');
	await page.getByRole('radio', { name: 'Pliki prywatne' }).check({ force: true });
	await expect(row(page, 'Prywatny.txt')).toBeVisible();
	await expect(bar(page)).toHaveCount(0);
	await row(page, 'Prywatny.txt').click();
	await bar(page).getByRole('button', { name: 'Przywróć' }).click();
	await expect(page.getByText('Kosz jest pusty.')).toBeVisible();
});

test('usuwa na zawsze dopiero po pytaniu, a nieudany zostaje zaznaczony', async ({ page }) => {
	await openApp(page, {
		path: '/trash',
		entries: [file('A.pdf'), file('B.pdf'), file('C.pdf')],
		trash: { 'A.pdf': {}, 'B.pdf': {}, 'C.pdf': {} },
		refuse: { 'B.pdf': 'REVISION_CONFLICT' }
	});
	await row(page, 'A.pdf').click();
	await bar(page).getByRole('button', { name: 'Usuń na zawsze' }).click();
	const dialog = page.getByRole('dialog', { name: 'Usunąć na zawsze?' });
	await expect(dialog).toContainText('„A.pdf”. Tego nie da się cofnąć.');
	await dialog.getByRole('button', { name: 'Anuluj' }).click();
	await expect(row(page, 'A.pdf')).toBeVisible();
	await row(page, 'B.pdf').click();
	await bar(page).getByRole('button', { name: 'Usuń na zawsze' }).click();
	await expect(dialog).toContainText('2 elementy');
	await dialog.getByRole('button', { name: 'Usuń na zawsze' }).click();
	await expect(status(page)).toContainText('Usunięto 1 z 2.');
	await expect(row(page, 'A.pdf')).toHaveCount(0);
	await expect(page.getByRole('checkbox', { name: 'Zaznacz: B.pdf' })).toBeChecked();
	await expect(page.getByRole('checkbox', { name: 'Zaznacz: C.pdf' })).not.toBeChecked();
});

test('przywraca kilka naraz: bez folderu, z zajętą nazwą i zwykły', async ({ page }) => {
	await openApp(page, {
		path: '/trash',
		entries: [
			folder('Umowy', { id: 'umowy' }),
			file('Zwykły.pdf'),
			file('Sierota.pdf', { parentId: 'umowy' }),
			file('Plan.dwg', { id: 'stary-plan' }),
			file('Plan.dwg', { id: 'nowy-plan' }),
			file('Oferta.pdf', { id: 'stara-oferta', sizeBytes: '1000' }),
			file('Oferta.pdf', { id: 'nowa-oferta' })
		],
		trash: { umowy: {}, 'Zwykły.pdf': {}, 'Sierota.pdf': { parentNames: ['Umowy'] }, 'stary-plan': {}, 'stara-oferta': {} }
	});
	for (const name of ['Zwykły.pdf', 'Sierota.pdf', 'Plan.dwg', 'Oferta.pdf']) await row(page, name).click();
	await bar(page).getByRole('button', { name: 'Przywróć' }).click();
	await expect(status(page)).toContainText('Przywrócono: 2 (w tym 1 do: Pliki wspólne)');
	const dialog = page.getByRole('dialog');
	await expect(dialog).toContainText('W folderze jest już „Plan.dwg”.');
	await dialog.getByRole('button', { name: 'Zachowaj oba' }).click();
	await expect(dialog).toContainText('W folderze jest już „Oferta.pdf”.');
	await dialog.getByRole('button', { name: 'Zastąp' }).click();
	await expect(dialog).toHaveCount(0);
	await expect(status(page)).toContainText('Zastąpiono plik');
	await expect(row(page, 'Umowy')).toBeVisible();
	await expect(page.getByRole('listitem')).toHaveCount(1);
	await page.goto('/');
	for (const name of ['Zwykły', 'Sierota', 'Plan (1)']) await expect(page.getByRole('row', { name })).toBeVisible();
});

test('przywrócony plik od razu jest na liście plików', async ({ page, isMobile }) => {
	test.skip(isMobile, 'Przycisk przy wierszu jest na komputerze.');
	await openApp(page, { entries: [file('Plan.dwg'), file('Inny.pdf')], trash: { 'Plan.dwg': {} } });
	await expect(page.getByRole('row', { name: 'Inny' })).toBeVisible();
	await page.getByRole('link', { name: 'Kosz' }).click();
	await row(page, 'Plan.dwg').hover();
	await page.getByRole('button', { name: 'Przywróć: Plan.dwg' }).click();
	await expect(status(page)).toHaveText('Przywrócono');
	await page.getByRole('link', { name: 'Pliki wspólne' }).click();
	await expect(page.getByRole('row', { name: 'Plan' })).toBeVisible();
});

test('długi kosz doczytuje się sam, a błąd nie udaje pustego kosza', async ({ page }) => {
	const entries = Array.from({ length: 70 }, (_, index) => file(`Plik ${index + 1}.pdf`));
	await openApp(page, { path: '/trash', entries, trash: Object.fromEntries(entries.map((entry) => [(entry as { id: string }).id, {}])) });
	await expect(row(page, 'Plik 1.pdf')).toBeVisible();
	await page.mouse.move(400, 400);
	await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
	await expect(page.getByRole('listitem')).toHaveCount(70);

	await page.route('**/ListTrash', (route) =>
		route.fulfill({ status: 403, headers: { 'access-control-allow-origin': '*' }, contentType: 'application/json', body: '{"code":"permission_denied"}' })
	);
	await page.reload();
	await expect(page.getByRole('alert')).toBeVisible();
	await expect(page.getByText('Kosz jest pusty.')).toHaveCount(0);
});

for (const width of [320, 390]) {
	test(`kosz mieści się na telefonie: ${width}`, async ({ page }) => {
		await page.setViewportSize({ width, height: 800 });
		await openApp(page, { path: '/trash', entries: [file('BardzoDługaNazwa'.repeat(8) + '.dwg')], trash: { [`${'BardzoDługaNazwa'.repeat(8)}.dwg`]: {} } });
		await page.getByRole('listitem').click();
		await expect(bar(page).getByRole('button', { name: 'Przywróć' })).toBeInViewport({ ratio: 1 });
		expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
	});
}
