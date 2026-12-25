import { test, type Page } from 'playwright/test';
import { file, openApp } from '../e2e/support/app.js';

const settings = { revision: '1', maxUploadBytes: '100000000', r2LimitBytes: '1000000000', rustfsLimitBytes: '1000000000', r2MaxCapacityBytes: '1000000000', rustfsMaxCapacityBytes: '1000000000' };
const names = ['Plan.pdf', 'Oferta.pdf'];
const open: Record<string, (page: Page) => Promise<void>> = {
	storageOn: (page) => openApp(page, { path: '/admin/magazyn', answer: (m) => m === 'GetUploadLimits' ? { maxUploadBytes: '100000000', canManage: true } : m === 'GetStorageSettings' ? { settings } : undefined }),
	storageOff: (page) => openApp(page, { path: '/admin/magazyn', answer: (m) => m === 'GetUploadLimits' ? { maxUploadBytes: '100000000', canManage: true } : m === 'GetStorageSettings' ? { settings } : m === 'GetDirectUploadStatus' ? { available: false } : undefined }),
	trash: (page) => openApp(page, { path: '/trash', entries: names.map((n) => file(n)), trash: Object.fromEntries(names.map((n) => [n, {}])) })
};

for (const [place, go] of Object.entries(open)) test(place, async ({ page }, info) => {
	const tag = `DIAG ${info.project.name} ${place}`;
	await go(page);
	const group = page.getByRole('radiogroup').first();
	await group.locator('[data-lift]').waitFor({ state: 'attached' });
	await page.waitForTimeout(1200);
	await group.scrollIntoViewIfNeeded();
	const labels = group.locator('label');
	const count = await labels.count();
	for (let i = 0; i < count; i++) {
		const box = (await labels.nth(i).boundingBox())!;
		await page.evaluate(() => {
			const w = window as any; w.log = []; w.run = true; const start = performance.now();
			const look = () => { const m = document.querySelector<HTMLElement>('[role=radiogroup] [data-lift]'); w.log.push([Math.round(performance.now() - start), Number(m?.dataset.lift), Math.round(m?.getBoundingClientRect().x ?? -1), Math.round(m?.getBoundingClientRect().width ?? -1)]); if (w.run) requestAnimationFrame(look); };
			look();
		});
		await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
		await page.mouse.down();
		await page.waitForTimeout(90);
		await page.mouse.up();
		await page.waitForTimeout(1300);
		const r = await page.evaluate(() => { const w = window as any; w.run = false; const l = w.log as number[][]; return { reduced: matchMedia('(prefers-reduced-motion: reduce)').matches, frames: l.length, max: Math.max(...l.map((x) => x[1])), up: l.filter((x) => x[1] > 0.5).length, trace: l.filter((_, k) => k % 4 === 0).slice(0, 26).map((x) => x.slice(1).join('/')).join(' ') }; });
		console.log(`${tag} click ${i} ${JSON.stringify(r)}`);
	}
	for (let i = 0; i < Math.min(count, 2); i++) {
		const box = (await labels.nth(i).boundingBox())!;
		await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
		await page.mouse.down();
		await page.waitForTimeout(700);
		const area = (await group.boundingBox())!;
		const clip = { x: Math.max(area.x - 14, 0), y: area.y - 14, width: area.width + 28, height: area.height + 28 };
		const style = await group.locator('[data-lift] > div').last().evaluate((e) => { const s = getComputedStyle(e); return [s.opacity, s.backgroundColor, s.boxShadow, s.borderRadius].join(' | '); });
		console.log(`${tag} hold ${i} ${style}`);
		console.log(`${tag} PNG${i} ${(await page.screenshot({ clip })).toString('base64')}`);
		await page.mouse.up();
		await page.waitForTimeout(600);
	}
});
