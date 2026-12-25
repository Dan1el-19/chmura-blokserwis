import { test, type Page } from 'playwright/test';
import { file, folder, openApp } from '../e2e/support/app.js';
import { FakeQuotes, quote } from '../e2e/support/quotes.js';

const settings = { revision: '1', maxUploadBytes: '100000000', r2LimitBytes: '1000000000', rustfsLimitBytes: '1000000000', r2MaxCapacityBytes: '1000000000', rustfsMaxCapacityBytes: '1000000000' };
const storage = (page: Page, available: () => boolean) => openApp(page, { path: '/admin/magazyn', answer: (m) => m === 'GetUploadLimits' ? { maxUploadBytes: '100000000', canManage: true } : m === 'GetStorageSettings' ? { settings } : m === 'GetDirectUploadStatus' ? { available: available() } : undefined });
const group = (page: Page) => page.getByRole('radiogroup').first();

async function press(page: Page, tag: string, index: number) {
	const box = (await group(page).locator('label').nth(index).boundingBox())!;
	await page.evaluate(() => {
		const w = window as any; w.log = []; w.run = true;
		const look = () => { const m = document.querySelector<HTMLElement>('[role=radiogroup] [data-lift]'); w.log.push([Number(m?.dataset.lift ?? -1), Math.round(m?.getBoundingClientRect().x ?? -1)]); if (w.run) requestAnimationFrame(look); };
		look();
	});
	await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
	await page.mouse.down(); await page.waitForTimeout(90); await page.mouse.up(); await page.waitForTimeout(1100);
	const r = await page.evaluate(() => { const w = window as any; w.run = false; const l = w.log as number[][]; return { reduced: matchMedia('(prefers-reduced-motion: reduce)').matches, max: Math.max(...l.map((x) => x[0])), up: l.filter((x) => x[0] > 0.5).length, frames: l.length, places: new Set(l.map((x) => x[1])).size, from: l[0][1], to: l.at(-1)![1] }; });
	console.log(`DIAG ${tag} press ${index} ${JSON.stringify(r)}`);
}
const ready = async (page: Page) => { await group(page).locator('[data-lift]').waitFor({ state: 'attached' }); await page.waitForTimeout(800); };
const variants: Record<string, () => Promise<void> | void> = {};
const run = (name: string, work: (page: Page, tag: string) => Promise<void>) => test(name, async ({ page }, info) => { await work(page, `${info.project.name} ${name}`); });

run('quotes', async (page, tag) => {
	await new FakeQuotes([quote('q1'), quote('q2', { archived: true }, { title: 'Dawna' })]).install(page);
	await openApp(page, { path: '/wyceny', organizations: ['Blokserwis'] });
	await ready(page); await press(page, tag, 1); await press(page, tag, 0);
});
run('move', async (page, tag) => {
	await openApp(page, { entries: [folder('Umowy', { id: 'u' }), file('Dach.pdf', { id: 'd' })] });
	await page.getByRole('button', { name: 'Działania: Dach.pdf' }).click();
	await page.getByRole('menuitem', { name: 'Przenieś' }).click();
	await ready(page); await press(page, tag, 1); await press(page, tag, 0);
});
run('reduced', async (page, tag) => {
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await storage(page, () => true);
	await ready(page); await press(page, tag, 1); await press(page, tag, 0);
});
run('dark', async (page, tag) => {
	await page.emulateMedia({ colorScheme: 'dark' });
	await storage(page, () => false);
	await ready(page); await press(page, tag, 1); await press(page, tag, 0);
	const box = (await group(page).locator('label').nth(1).boundingBox())!;
	await page.mouse.move(box.x + 20, box.y + 20); await page.mouse.down(); await page.waitForTimeout(600);
	const area = (await group(page).boundingBox())!;
	console.log(`DIAG ${tag} PNG0 ${(await page.screenshot({ clip: { x: Math.max(area.x - 14, 0), y: area.y - 14, width: area.width + 28, height: area.height + 28 } })).toString('base64')}`);
});
run('wentOff', async (page, tag) => {
	let on = true;
	await storage(page, () => on);
	await ready(page); await press(page, tag, 2);
	on = false;
	await page.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); window.dispatchEvent(new Event('visibilitychange')); });
	await page.getByText('Serwer jest nieosiągalny').waitFor({ timeout: 40_000 }).catch(() => console.log(`DIAG ${tag} no change`));
	await press(page, tag, 2); await press(page, tag, 1); await press(page, tag, 0);
	await page.reload(); await ready(page); await press(page, tag, 1);
});
