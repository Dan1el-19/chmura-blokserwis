/* Temporary: follows a menu on the phone. Removed before merge. */
import { expect, test } from 'playwright/test';
import { openApp } from './support/app.js';
import { FakeQuotes, quote } from './support/quotes.js';

test.skip(!process.env.RECORD, 'only for the check');
for (let round = 0; round < 4; round++)
	test(`ślad menu ${round}`, async ({ page, isMobile }, info) => {
		test.skip(!isMobile, 'telefon');
		await new FakeQuotes([quote('q1', {}, { title: 'Garaż' }), quote('q2', {}, { title: 'Rampa' })]).install(page);
		await page.addInitScript(() => {
			const log: string[] = (window as never as { log: string[] }).log = [];
			const name = (node: unknown) => node instanceof Element ? `${node.tagName}.${node.getAttribute('role') ?? ''}.${node.getAttribute('aria-label') ?? node.textContent?.slice(0, 20)}` : String(node);
			const say = (text: string) => log.push(`${Math.round(performance.now())} ${text}`);
			for (const type of ['pointerdown', 'pointerup', 'pointercancel', 'click', 'focusin', 'focusout', 'scroll', 'keydown', 'contextmenu'])
				addEventListener(type, (event) => say(`${type} ${(event as PointerEvent).pointerType ?? ''} ${name(event.target)} ${(event as MouseEvent).clientX ?? ''},${(event as MouseEvent).clientY ?? ''}`), true);
			new MutationObserver((records) => records.forEach((record) => {
				for (const node of record.addedNodes) if (node instanceof Element && (node.matches('[role=menu], main *') || node.querySelector('[role=menu]'))) say(`+ ${name(node)}`);
				for (const node of record.removedNodes) if (node instanceof Element) say(`- ${name(node)}`);
				if (record.attributeName === 'data-state' || record.attributeName === 'inert') say(`${record.attributeName}=${(record.target as Element).getAttribute(record.attributeName)} ${name(record.target)}`);
			})).observe(document, { childList: true, subtree: true, attributes: true });
		});
		await openApp(page, { path: '/wyceny' });
		await page.getByRole('button', { name: 'Działania: Garaż', exact: true }).click();
		const ok = await page.getByRole('menuitem', { name: 'Edytuj', exact: true }).click({ timeout: 3000 }).then(() => true, () => false);
		console.log(`[${info.project.name}] ${round} ${ok} ${page.url()}\n` + (await page.evaluate(() => (window as never as { log: string[] }).log)).slice(-60).join('\n'));
		expect(ok).toBe(true);
	});
