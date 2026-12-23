import { expect, test, type Page } from 'playwright/test';
import { file, folder, openApp } from './support/app.js';

const entries = [
	folder('Umowy', { id: 'u' }),
	folder('Zdjęcia', { id: 'z' }),
	file('Aneks.pdf', { id: 'a', parentId: 'u' }),
	...['Dach.pdf', 'Elewacja.pdf', 'Fundament.pdf', 'Garaż.pdf'].map((name, index) => file(name, { id: `f${index}` }))
];

/** Names of the elements that move now; a skeleton and the wheel of a wait only blink and turn. */
const moving = (page: Page) =>
	page.evaluate(() =>
		document
			.getAnimations()
			.filter((animation) => !(animation instanceof CSSAnimation) && animation.playState === 'running')
			.map(({ effect }) => (effect as KeyframeEffect).target?.outerHTML.slice(0, 80))
	);

/** Runs after the next frame that is drawn, while things still move. */
const nextFrames = (page: Page, count = 3) =>
	page.evaluate(async (count) => {
		for (let i = 0; i < count; i++) await new Promise(requestAnimationFrame);
	}, count);

const row = (page: Page, name: string) => page.getByRole('row', { name });
const actions = (page: Page, name: string) => page.getByRole('button', { name: `Działania: ${name}` });

test('szybkie otwieranie i zamykanie menu nie zostawia go w połowie', async ({ page }) => {
	await openApp(page, { entries });
	await actions(page, 'Dach.pdf').click();
	await expect(page.getByRole('menu')).toBeVisible();
	for (let i = 0; i < 4; i++) {
		await page.keyboard.press('Escape');
		await nextFrames(page);
		await page.keyboard.press('Enter');
		await nextFrames(page);
	}
	const menu = page.getByRole('menu');
	await expect(menu).toHaveCount(1);
	await expect(menu).toHaveCSS('opacity', '1');
	await expect(menu).toHaveCSS('transform', 'none');
	await page.keyboard.press('Escape');
	await expect(menu).toHaveCount(0);
	await expect(actions(page, 'Dach.pdf')).toBeFocused();
});

test('strona działa od razu, gdy okno jeszcze znika', async ({ page }) => {
	await openApp(page, { entries });
	await actions(page, 'Dach.pdf').click();
	await page.getByRole('menuitem', { name: 'Szczegóły' }).click();
	await expect(page.getByRole('dialog')).not.toHaveAttribute('data-moving');
	// Slow enough to look at the page while the window goes away.
	await page.addStyleTag({ content: ':root { --t-quick: 1500ms !important }' });
	const target = (await page.getByRole('button', { name: 'Elewacja' }).first().boundingBox())!;
	const under = await page.evaluate(async ({ x, y }) => {
		document.querySelector('[role=dialog]')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
		await new Promise(requestAnimationFrame);
		await new Promise(requestAnimationFrame);
		const still = document.querySelector('[role=dialog]') !== null;
		return { still, name: document.elementFromPoint(x, y)?.closest('tr')?.textContent };
	}, { x: target.x + 5, y: target.y + target.height / 2 });
	expect(under.still).toBe(true);
	expect(under.name).toContain('Elewacja');
	await expect(page.getByRole('dialog')).toHaveCount(0);
	await expect(actions(page, 'Dach.pdf')).toBeFocused();
});

test('okno wchodzi i staje dokładnie na swoim miejscu', async ({ page, isMobile }) => {
	await openApp(page, { entries });
	await actions(page, 'Dach.pdf').click();
	await page.getByRole('menuitem', { name: 'Szczegóły' }).click();
	const dialog = page.getByRole('dialog', { name: 'Szczegóły' });
	await expect(dialog).toHaveCSS('transform', 'none');
	await expect(dialog).not.toHaveAttribute('data-moving');
	const box = (await dialog.boundingBox())!;
	const { width, height } = page.viewportSize()!;
	expect(box.x + box.width / 2).toBeCloseTo(width / 2, 0);
	if (isMobile) expect(box.y + box.height).toBeCloseTo(height - 8, 0);
	expect(await dialog.evaluate((element) => getComputedStyle(element).backdropFilter)).toContain('blur');
});

test('po wyrzuceniu pliku wiersze pod nim dojeżdżają na miejsce', async ({ page }) => {
	await openApp(page, { entries });
	await expect(row(page, 'Garaż')).toBeVisible();
	const slid = page.evaluate(
		() =>
			new Promise<boolean>((resolve) => {
				const end = performance.now() + 4000;
				const look = () => {
					const found = document.getAnimations().some(({ effect }) => {
						const { target } = effect as KeyframeEffect;
						return target instanceof HTMLTableRowElement && getComputedStyle(target).transform !== 'none';
					});
					if (found || performance.now() > end) resolve(found);
					else requestAnimationFrame(look);
				};
				look();
			})
	);
	await actions(page, 'Dach.pdf').click();
	await page.getByRole('menuitem', { name: 'Do kosza' }).click();
	expect(await slid).toBe(true);
	await expect(row(page, 'Dach')).toHaveCount(0);
	await expect(row(page, 'Garaż')).toHaveCSS('transform', 'none');
	const [above, below] = [(await row(page, 'Elewacja').boundingBox())!, (await row(page, 'Fundament').boundingBox())!];
	expect(below.y).toBeCloseTo(above.y + above.height, 0);

	await page.getByRole('button', { name: 'Cofnij' }).click();
	await expect(row(page, 'Dach')).toHaveCSS('opacity', '1');
	await expect(row(page, 'Dach')).toHaveCount(1);
});

test('folder otwiera się bez czekania na ruch, a strona nie rozjeżdża się na boki', async ({ page }) => {
	await openApp(page, { entries });
	await page.getByRole('link', { name: 'Umowy' }).last().click();
	await expect(row(page, 'Aneks')).toBeVisible();
	await expect(row(page, 'Dach')).toHaveCount(0);
	expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);

	// Both lists are known now, so the content is there in the very next frame and moves.
	await page.goBack();
	await expect(row(page, 'Dach')).toBeVisible();
	await expect.poll(() => moving(page)).toEqual([]);
	const link = page.getByRole('link', { name: 'Umowy' }).last();
	const ways = await link.evaluate(async (element: HTMLElement) => {
		element.click();
		for (let i = 0; i < 30; i++) {
			await new Promise(requestAnimationFrame);
			const content = document.querySelector('main table')?.parentElement;
			const [animation] = content?.getAnimations() ?? [];
			if (!animation) continue;
			const [from] = (animation.effect as KeyframeEffect).getKeyframes();
			return { from: from.transform, aneks: content!.textContent!.includes('Aneks'), wide: document.documentElement.scrollWidth - innerWidth };
		}
	});
	expect(ways).toEqual({ from: 'translateX(24px)', aneks: true, wide: expect.any(Number) });
	expect(ways!.wide).toBeLessThanOrEqual(0);
	await expect.poll(() => moving(page)).toEqual([]);
});

test('menu telefonu daje się zamknąć w połowie otwierania', async ({ page, isMobile }) => {
	test.skip(!isMobile, 'układ telefonu');
	await openApp(page, { entries });
	const header = page.getByRole('banner');
	for (let i = 0; i < 3; i++) {
		await header.getByRole('button', { name: 'Otwórz menu' }).click();
		await nextFrames(page);
		await header.getByRole('button', { name: 'Zamknij menu' }).click();
		await nextFrames(page, 2);
	}
	await expect(header.getByRole('link', { name: 'Kosz' })).toHaveCount(0);
	await expect(page.locator('main')).not.toHaveAttribute('inert');
	await expect(header.getByRole('button', { name: 'Otwórz menu' })).toBeFocused();
	expect(await page.evaluate(() => scrollY)).toBe(0);
});

test.describe('ograniczony ruch', () => {
	test.use({ contextOptions: { reducedMotion: 'reduce' } });

	test('menu, okna, wiersze i ekrany zmieniają się bez ruchu', async ({ page }) => {
		await openApp(page, { entries });
		// Catches every animation that lasts, also one that would be over before the test looks.
		await page.evaluate(() => {
			const seen: string[] = ((window as unknown as { seen: string[] }).seen = []);
			const animate = Element.prototype.animate;
			Element.prototype.animate = function (frames, options) {
				const duration = typeof options === 'number' ? options : Number(options?.duration ?? 0);
				if (duration > 0) seen.push(this.outerHTML.slice(0, 80));
				return animate.call(this, frames, options);
			};
			document.addEventListener('transitionrun', ({ target }) => seen.push((target as Element).outerHTML.slice(0, 80)), true);
		});
		await actions(page, 'Dach.pdf').click();
		await page.getByRole('menuitem', { name: 'Zmień nazwę' }).click();
		await page.keyboard.press('Escape');
		await expect(page.getByRole('dialog')).toHaveCount(0);
		await actions(page, 'Dach.pdf').click();
		await page.getByRole('menuitem', { name: 'Do kosza' }).click();
		await expect(row(page, 'Dach')).toHaveCount(0);
		await page.getByRole('link', { name: 'Umowy' }).last().click();
		await expect(row(page, 'Aneks')).toBeVisible();
		await page.goBack();
		await expect(row(page, 'Elewacja')).toBeVisible();
		expect(await page.evaluate(() => (window as unknown as { seen: string[] }).seen)).toEqual([]);
	});
});
