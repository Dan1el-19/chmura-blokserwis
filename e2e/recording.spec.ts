/* Temporary: frames, videos and frame times of the motion. Removed before merge. */
import { mkdirSync, renameSync, writeFileSync } from 'node:fs';
import { test, type Page } from 'playwright/test';
import { file, folder, openApp } from './support/app.js';
import { FakeQuotes, line, quote } from './support/quotes.js';

test.skip(!process.env.RECORD, 'only for recordings');
test.setTimeout(150_000);
mkdirSync('recording', { recursive: true });

const entries = [
	folder('Umowy', { id: 'u' }),
	folder('Zdjęcia', { id: 'z' }),
	folder('Aneksy', { id: 'an', parentId: 'u' }),
	file('Umowa Lipowa 4.pdf', { id: 'ul', parentId: 'u' }),
	file('Umowa Klonowa 12.pdf', { id: 'uk', parentId: 'u' }),
	...['Dach', 'Elewacja', 'Fundament', 'Garaż', 'Instalacja', 'Klatka A', 'Klatka B', 'Oferta', 'Parking', 'Rzut parteru', 'Schemat', 'Taras'].map((name, i) => file(`${name}.pdf`, { id: `f${i}` }))
];
const quotes = () => new FakeQuotes(['Brama wjazdowa', 'Domofony klatka A', 'Kontrola dostępu', 'Monitoring parkingu', 'Szlaban'].map((title, i) =>
	quote(`q${i}`, {}, { title, client: 'Wspólnota Testowa', documentDate: '2026-12-01', lines: [line('Pozycja', '1', `${900 + i * 731}`)] })));

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: false });

/** Slows everything down and takes pictures at the given moments of real time. */
async function frames(page: Page, name: string, act: () => Promise<unknown>, moments = [30, 80, 140, 220, 330]) {
	const RATE = 0.04;
	const cdp = await page.context().newCDPSession(page);
	await cdp.send('Animation.enable');
	await cdp.send('Animation.setPlaybackRate', { playbackRate: RATE });
	await act();
	const start = Date.now();
	for (const moment of moments) {
		const wait = moment / RATE - (Date.now() - start);
		if (wait > 0) await page.waitForTimeout(wait);
		await page.screenshot({ path: `recording/${name}-${String(moment).padStart(3, '0')}.png` });
	}
	await cdp.send('Animation.setPlaybackRate', { playbackRate: 20 });
	await page.waitForTimeout(400);
	await cdp.send('Animation.setPlaybackRate', { playbackRate: 1 });
	await cdp.detach();
}

for (const colorScheme of ['light', 'dark'] as const) {
	test(`klatki ${colorScheme}`, async ({ browser, browserName, isMobile }) => {
		test.skip(browserName !== 'chromium' || !isMobile, 'one phone is enough');
		const context = await browser.newContext({ viewport: { width: 390, height: 780 }, deviceScaleFactor: 1, colorScheme, isMobile: true, hasTouch: true, baseURL: 'http://127.0.0.1:3100', locale: 'pl-PL' });
		const page = await context.newPage();
		await quotes().install(page);
		await openApp(page, { entries });
		await button(page, 'Działania: Dach').waitFor();
		const shoot = (name: string, act: () => Promise<unknown>, moments?: number[]) => frames(page, `${name}-${colorScheme}`, act, moments);
		await shoot('1-plus', () => page.getByRole('button', { name: 'Dodaj' }).tap());
		await shoot('2-okno', () => page.getByRole('menuitem', { name: 'Nowy folder' }).tap());
		await shoot('3-okno-znika', () => page.getByRole('button', { name: 'Anuluj' }).tap(), [20, 50, 80, 110, 140]);
		await shoot('4-menu-glowne', () => page.getByRole('button', { name: 'Otwórz menu' }).tap());
		await shoot('5-menu-znika', () => page.getByRole('button', { name: 'Zamknij menu' }).tap(), [20, 50, 80, 110, 140]);
		await shoot('6-menu-wiersza', () => button(page, 'Działania: Elewacja').tap());
		await shoot('7-do-kosza', () => page.getByRole('menuitem', { name: 'Do kosza' }).tap(), [40, 90, 150, 220, 340]);
		await shoot('8-folder', () => page.getByRole('link', { name: 'Umowy' }).tap());
		await page.goBack();
		await button(page, 'Działania: Dach').waitFor();
		await shoot('9-zaznaczenie', () => page.getByRole('checkbox', { name: 'Zaznacz: Dach.pdf' }).tap());
		await context.close();
	});

	test(`film ${colorScheme}`, async ({ browser, browserName, isMobile }) => {
		test.skip(browserName !== 'chromium' || !isMobile, 'one phone is enough');
		const size = { width: 390, height: 780 };
		const context = await browser.newContext({ viewport: size, recordVideo: { dir: 'recording', size }, colorScheme, isMobile: true, hasTouch: true, baseURL: 'http://127.0.0.1:3100', locale: 'pl-PL' });
		const page = await context.newPage();
		await quotes().install(page);
		await openApp(page, { entries });
		await button(page, 'Działania: Dach').waitFor();
		const rest = (ms = 700) => page.waitForTimeout(ms);
		await rest(900);
		await page.getByRole('button', { name: 'Dodaj' }).tap();
		await rest();
		await page.getByRole('menuitem', { name: 'Nowy folder' }).tap();
		await rest(1000);
		await page.getByRole('button', { name: 'Anuluj' }).tap();
		await rest();
		await page.getByRole('link', { name: 'Umowy' }).tap();
		await rest(900);
		await page.getByRole('link', { name: 'Wróć do' }).tap();
		await rest(900);
		await button(page, 'Działania: Elewacja').tap();
		await rest();
		await page.getByRole('menuitem', { name: 'Do kosza' }).tap();
		await rest(1100);
		await page.getByRole('button', { name: 'Cofnij' }).tap();
		await rest(900);
		await page.getByRole('checkbox', { name: 'Zaznacz: Dach.pdf' }).tap();
		await rest();
		await page.getByRole('button', { name: 'Wyczyść zaznaczenie' }).tap();
		await rest();
		await page.getByRole('button', { name: 'Otwórz menu' }).tap();
		await rest(900);
		await page.getByRole('link', { name: 'Wyceny' }).tap();
		await rest(1100);
		const video = page.video()!;
		await context.close();
		renameSync(await video.path(), `recording/film-${colorScheme}.webm`);
	});
}

/** Frame times while a window comes in: as it is, with glass blurred on the way, and without any blur. */
test('czas klatek', async ({ browser, browserName, isMobile }) => {
	test.skip(browserName !== 'chromium' || !isMobile, 'one phone is enough');
	const results: Record<string, unknown> = {};
	const styles = {
		'jak w PR': '',
		'szkło rozmywane w ruchu': '.glass[data-moving], [data-moving] .glass { backdrop-filter: blur(24px) saturate(1.8) !important }',
		'bez rozmycia': '* { backdrop-filter: none !important }'
	};
	for (const [name, css] of Object.entries(styles)) {
		const context = await browser.newContext({ viewport: { width: 412, height: 839 }, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true, baseURL: 'http://127.0.0.1:3100', locale: 'pl-PL' });
		const page = await context.newPage();
		await openApp(page, { entries });
		await button(page, 'Działania: Dach').waitFor();
		if (css) await page.addStyleTag({ content: css });
		const times: number[][] = [];
		for (let i = 0; i < 6; i++) {
			await button(page, 'Działania: Dach').tap();
			await page.getByRole('menuitem', { name: 'Szczegóły' }).waitFor();
			await page.waitForTimeout(400);
			const measured = page.evaluate(() => new Promise<number[]>((resolve) => {
				const frames: number[] = [];
				const start = performance.now();
				let last = start;
				requestAnimationFrame(function next() {
					const now = performance.now();
					frames.push(now - last);
					last = now;
					if (now - start < 600) requestAnimationFrame(next);
					else resolve(frames);
				});
			}));
			await page.getByRole('menuitem', { name: 'Szczegóły' }).tap();
			times.push(await measured);
			await page.keyboard.press('Escape');
			await page.waitForTimeout(400);
		}
		const all = times.slice(1).flat().sort((a, b) => a - b);
		results[name] = { frames: all.length / 5, median: all[all.length >> 1].toFixed(1), p95: all[Math.floor(all.length * 0.95)].toFixed(1), max: all.at(-1)!.toFixed(1) };
		await context.close();
	}
	writeFileSync('recording/klatki.json', JSON.stringify(results, null, 1));
});
