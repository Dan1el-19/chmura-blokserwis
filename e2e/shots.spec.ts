/* Temporary: pictures and measurements of the phone layout. Removed before merge. */
import { mkdirSync, writeFileSync } from 'node:fs';
import { test, type Page } from 'playwright/test';
import { file, folder, openApp } from './support/app.js';
import { FakeQuotes, line, quote } from './support/quotes.js';
import * as pb from '../src/lib/gen/unisource/v2/quotes_pb.js';

test.skip(!process.env.SHOTS, 'only for pictures');
test.setTimeout(120_000);
const dir = `shots/${process.env.SHOTS}`;
mkdirSync(dir, { recursive: true });

const price = (value: string) => ({ lines: [line('Pozycja', '1', value)] });
const quotes = () => [
	quote('q1', {}, { title: 'Lipowa 120', client: 'Prestiż', documentDate: '2026-12-17', ...price('16677') }),
	quote('q2', { number: 'W/003/2026', currentRevision: 1n }, { title: 'Próba - odbiór opisu rozwiązania', client: 'Odbiór wewnętrzny', documentDate: '2026-11-17', ...price('130') }),
	quote('q3', {}, { title: 'Kontrola dostępu', client: 'Drużynowa', documentDate: '2026-11-17', ...price('2568') }),
	quote('q4', { number: 'W/002/2026', currentRevision: 1n }, { title: 'Monitoring parkingu i wideodomofony w sześciu klatkach', client: 'Wspólnota Mieszkaniowa Zgierska 210', documentDate: '2026-11-17', ...price('1234567.89') }),
	quote('q5', { number: 'W/001/2026', currentRevision: 1n }, { title: 'Brama wjazdowa', client: 'Osiedle Klonowe', documentDate: '2026-11-17', priceMode: pb.QuotePriceMode.NET, ...price('48200') }),
	quote('q6', {}, { title: 'Nowa wycena', client: '', documentDate: '2026-11-17', lines: [] }),
	quote('q7', {}, { title: 'Bez klienta', client: '', documentDate: '2025-11-17', ...price('2568') }),
	...Array.from({ length: 8 }, (_, i) => quote(`r${i}`, {}, { title: `Domofon ${i + 1}`, client: 'Wspólnota Lipowa 4', documentDate: '2026-11-03', ...price(`${900 + i * 731}`) }))
];
const entries = [
	folder('Umowy', { id: 'u' }),
	folder('Aneksy', { id: 'a', parentId: 'u' }),
	file('Oferta.pdf', { id: 'f1' }),
	...Array.from({ length: 20 }, (_, i) => file(`Zdjęcie ${i + 1}.jpg`, { id: `z${i}` }))
];

const measured: Record<string, unknown>[] = [];
test.afterAll(() => writeFileSync(`${dir}/pomiar-${process.pid}.json`, JSON.stringify(measured, null, 1)));

/** The middle of what stands in the top bar, and where the page below it begins. */
async function measure(page: Page, name: string, width: number) {
	const result = await page.evaluate(() => {
		const middle = (element: Element | null | undefined) => {
			if (!element) return null;
			const { y, height } = element.getBoundingClientRect();
			return Math.round((y + height / 2) * 10) / 10;
		};
		const header = document.querySelector('header');
		const heading = header?.querySelector('h1');
		return {
			bar: header?.getBoundingClientRect().height,
			top: header?.getBoundingClientRect().y,
			logo: middle(header?.querySelector('svg[viewBox="0 0 32 24"]')),
			title: middle(heading?.parentElement),
			button: middle(header?.querySelector('button[aria-expanded]')),
			overflow: document.documentElement.scrollWidth - innerWidth
		};
	});
	measured.push({ name, width, ...result });
}

for (const colorScheme of ['dark', 'light'] as const)
	for (const width of [360, 412])
		test(`${colorScheme} ${width}`, async ({ browser, request }) => {
			const context = await browser.newContext({ viewport: { width, height: 732 }, deviceScaleFactor: 2, colorScheme, isMobile: true, hasTouch: true, baseURL: 'http://127.0.0.1:3100', locale: 'pl-PL', reducedMotion: 'reduce' });
			const shot = async (page: Page, name: string) => {
				await page.evaluate(() => document.fonts.ready);
				await page.waitForTimeout(350);
				await measure(page, name, width);
				await page.screenshot({ path: `${dir}/${name}-${width}-${colorScheme}.jpg`, quality: 85 });
			};
			const visit = async (path: string, options = {}) => {
				const page = await context.newPage();
				await new FakeQuotes(path.startsWith('/wyceny/') ? quotes().filter(({ id }) => path.includes(`/${id}`)) : quotes()).install(page);
				await openApp(page, { path, entries, trash: { z1: {}, z2: {} }, ...options });
				await page.waitForTimeout(700);
				return page;
			};
			const scroll = (page: Page, to: number) => page.evaluate((y) => scrollTo(0, y), to);

			let page = await visit('/', { signedIn: false });
			await shot(page, 'logowanie');
			await page.close();

			page = await visit('/');
			await shot(page, 'pliki');
			await scroll(page, 400);
			await shot(page, 'pliki-przewiniete');
			await scroll(page, 0);
			await page.getByRole('button', { name: 'Otwórz menu' }).click();
			await shot(page, 'pliki-menu');
			await page.getByRole('button', { name: 'Zamknij menu' }).click();
			await page.getByRole('button', { name: 'Działania: Umowy' }).click();
			await shot(page, 'menu-wiersza');
			await page.getByRole('menuitem', { name: 'Zmień nazwę' }).click();
			await shot(page, 'okno-nazwa');
			await page.close();

			page = await visit('/');
			await page.getByRole('button', { name: 'Oferta', exact: false }).first().click();
			await shot(page, 'podglad');
			await page.close();

			for (const [name, path] of [['prywatne', '/personal'], ['folder', '/?folder=u'], ['folder-glebiej', '/?folder=a'], ['kosz', '/trash'], ['ustawienia', '/settings'], ['wycena', '/wyceny/q2'], ['wycena-edycja', '/wyceny/q1?step=review']]) {
				page = await visit(path);
				await shot(page, name);
				if (name === 'folder-glebiej') {
					await page.getByRole('button', { name: 'Otwórz menu' }).click();
					await shot(page, 'folder-menu');
				}
				await page.close();
			}

			page = await visit('/wyceny');
			await shot(page, 'wyceny');
			await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
			await shot(page, 'wyceny-koniec');
			await scroll(page, 0);
			await page.getByRole('button', { name: 'Działania: Kontrola dostępu' }).click();
			await shot(page, 'wyceny-menu');
			await page.getByRole('menuitem', { name: 'Usuń' }).click();
			await shot(page, 'okno-usun');
			await page.getByRole('button', { name: 'Anuluj' }).click();
			await page.getByRole('checkbox', { name: 'Zaznacz: Kontrola dostępu' }).click();
			await shot(page, 'wyceny-zaznaczone');
			await page.close();

			page = await visit('/wyceny');
			await page.addStyleTag({ content: 'html { font-size: 150% }' });
			await shot(page, 'wyceny-150');
			await page.setViewportSize({ width: 320, height: 640 });
			await shot(page, 'wyceny-150-320');
			await page.close();

			page = await visit('/wyceny');
			await page.setViewportSize({ width: 320, height: 640 });
			await shot(page, 'wyceny-320');
			await page.close();

			const address = `oferta-${colorScheme}-${width}`;
			const picture = { id: 'p', name: 'Elewacja.jpg', type: 'image/svg+xml', content: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="800" height="470"><rect width="800" height="470" fill="teal"/></svg>').toString('base64') };
			await request.put(`http://localhost:8787/test/${address}`, { data: { root: { id: 'k', name: 'Zdjęcia przed montażem', children: [picture] } } });
			page = await context.newPage();
			await page.goto(`/s/${address}`);
			await shot(page, 'klient');
			await page.close();

			page = await context.newPage();
			await page.route('**/*.js', (route) => new Promise((done) => setTimeout(done, 4000)).then(() => route.continue()).catch(() => {}));
			await page.goto('/', { waitUntil: 'commit' });
			await page.waitForTimeout(500);
			await shot(page, 'szkielet');
			await context.close();
		});

test('szerokie okno', async ({ browser }) => {
	const context = await browser.newContext({ viewport: { width: 1280, height: 760 }, colorScheme: 'dark', baseURL: 'http://127.0.0.1:3100', locale: 'pl-PL', reducedMotion: 'reduce' });
	const page = await context.newPage();
	await new FakeQuotes(quotes()).install(page);
	await openApp(page, { path: '/wyceny' });
	await page.waitForTimeout(700);
	await page.screenshot({ path: `${dir}/komputer-wyceny.jpg`, quality: 85 });
	await page.getByRole('button', { name: 'Działania: Kontrola dostępu' }).click();
	await page.getByRole('menuitem', { name: 'Usuń' }).click();
	await page.waitForTimeout(300);
	await page.screenshot({ path: `${dir}/komputer-okno.jpg`, quality: 85 });
	const login = await context.newPage();
	await openApp(login, { signedIn: false });
	await login.waitForTimeout(500);
	await login.screenshot({ path: `${dir}/komputer-logowanie.jpg`, quality: 85 });
	await context.close();
});
