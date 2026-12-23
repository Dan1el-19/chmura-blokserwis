/* Temporary: where a menu stands in its first frames. Removed before merge. */
import { test } from 'playwright/test';
import { openApp } from './support/app.js';
import { FakeQuotes, quote } from './support/quotes.js';

test.skip(!process.env.RECORD, 'only for the check');
for (let round = 0; round < 3; round++)
	test(`miejsce menu ${round}`, async ({ page }, info) => {
		await new FakeQuotes([quote('q1', {}, { title: 'Garaż' }), quote('q2', {}, { title: 'Rampa' })]).install(page);
		await openApp(page, { path: '/wyceny' });
		const button = page.getByRole('button', { name: 'Działania: Garaż', exact: true });
		await button.waitFor();
		await page.evaluate(() => {
			const log: string[] = (window as never as { log: string[] }).log = [];
			let last = '';
			const look = (when: string) => {
				const menu = document.querySelector('[role=menu]');
				if (!menu) return;
				const { x, y, width, height } = menu.getBoundingClientRect();
				const text = `${[x, y, width, height].map(Math.round)} | ${(menu.parentElement as HTMLElement).style.transform} | ${getComputedStyle(menu).transform} ${getComputedStyle(menu).transformOrigin} | ${menu.getAttribute('data-side')}`;
				if (text !== last) log.push(`${Math.round(performance.now())} ${when} ${text}`);
				last = text;
			};
			const frame = () => { look('frame'); requestAnimationFrame(frame); };
			frame();
			new MutationObserver(() => look('change')).observe(document, { subtree: true, childList: true, attributes: true });
			addEventListener('pointerup', (event) => { log.push(`${Math.round(performance.now())} up ${(event.target as Element).tagName} ${event.clientX},${event.clientY}`); look('up'); }, true);
		});
		await button.click();
		await page.waitForTimeout(400);
		const box = await button.boundingBox();
		console.log(`[${info.project.name}] ${round} ${JSON.stringify(box)}\n` + (await page.evaluate(() => (window as never as { log: string[] }).log)).slice(0, 14).join('\n'));
	});
