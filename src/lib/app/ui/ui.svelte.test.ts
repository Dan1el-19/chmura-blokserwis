import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { page, userEvent } from 'vitest/browser';
import FileIcon from './FileIcon.svelte';
import UiTestShell from './UiTestShell.svelte';

afterEach(() => page.viewport(1440, 900));

describe('Menu', () => {
	it('strzałka i Enter uruchamiają drugą pozycję', async () => {
		const run = vi.fn();
		const screen = await render(UiTestShell, { run });
		screen.getByRole('button', { name: 'Akcje pliku' }).element().focus();
		await userEvent.keyboard('{Enter}');
		await expect.element(screen.getByRole('menuitem', { name: 'Otwórz' })).toHaveFocus();
		await userEvent.keyboard('{ArrowDown}{Enter}');
		expect(run.mock.calls).toEqual([['rename']]);
	});

	it('Escape zamyka i oddaje fokus przyciskowi', async () => {
		const screen = await render(UiTestShell, { run: vi.fn() });
		const trigger = screen.getByRole('button', { name: 'Akcje pliku' });
		await trigger.click();
		await expect.element(screen.getByRole('menu')).toBeVisible();
		await userEvent.keyboard('{Escape}');
		await expect.element(screen.getByRole('menu')).not.toBeInTheDocument();
		await expect.element(trigger).toHaveFocus();
	});

	it.each([
		{ name: 'w tym samym miejscu niczego nie wybiera', moved: 0, chosen: [] },
		{ name: 'po przeciągnięciu wybiera pozycję', moved: 40, chosen: [['rename']] }
	])('puszczenie przycisku myszy, który otworzył menu, $name', async ({ moved, chosen }) => {
		const run = vi.fn();
		const screen = await render(UiTestShell, { run });
		const press = (type: string, element: Element, y: number) =>
			element.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerType: 'mouse', button: 0, clientX: 50, clientY: y }));
		press('pointerdown', screen.getByRole('button', { name: 'Akcje pliku' }).element(), 50);
		const item = screen.getByRole('menuitem').nth(1);
		await expect.element(item).toBeInTheDocument();
		press('pointerup', item.element(), 50 + moved);
		expect(run.mock.calls).toEqual(chosen);
	});

	it('na telefonie pozycje są wygodne do dotknięcia', async () => {
		await page.viewport(390, 800);
		const screen = await render(UiTestShell, { run: vi.fn() });
		await screen.getByRole('button', { name: 'Akcje pliku' }).click();
		await expect.element(screen.getByRole('menu')).toBeVisible();
		// It grows while it comes in.
		await expect.element(screen.getByRole('menu')).not.toHaveAttribute('data-moving');
		const heights = screen.getByRole('menuitem').elements().map((item) => item.getBoundingClientRect().height);
		expect(heights).toHaveLength(3);
		expect(Math.min(...heights)).toBeGreaterThanOrEqual(44);
	});
});

describe('Dialog', () => {
	it('tytuł jest nazwą okna, a Escape zamyka i oddaje fokus', async () => {
		const screen = await render(UiTestShell, { run: vi.fn() });
		const opener = screen.getByRole('button', { name: 'Pokaż okno' });
		await opener.click();
		await expect.element(screen.getByRole('dialog', { name: 'Nowy folder' })).toBeVisible();
		await userEvent.keyboard('{Escape}');
		await expect.element(screen.getByRole('dialog')).not.toBeInTheDocument();
		await expect.element(opener).toHaveFocus();
	});

	it.each([390, 1440])('okno ma właściwe miejsce przy szerokości %i', async (width) => {
		await page.viewport(width, 800);
		const screen = await render(UiTestShell, { run: vi.fn() });
		await screen.getByRole('button', { name: 'Pokaż okno' }).click();
		const dialog = screen.getByRole('dialog');
		await expect.element(dialog).toBeVisible();
		await expect.element(dialog).not.toHaveAttribute('data-moving');
		const box = dialog.element().getBoundingClientRect();
		if (width === 390) {
			expect([box.left, box.right, box.bottom]).toEqual([8, 382, 792]);
		} else {
			expect(box.left + box.width / 2).toBeCloseTo(width / 2, 0);
			expect(box.top + box.height / 2).toBeCloseTo(400, 0);
		}
	});
});

it('pole ma etykietę i pismo, którego iPhone nie powiększa', async () => {
	const screen = await render(UiTestShell, { run: vi.fn() });
	await screen.getByRole('button', { name: 'Pokaż okno' }).click();
	const field = screen.getByLabelText('E-mail');
	await field.fill('a@example.com');
	await expect.element(field).toHaveValue('a@example.com');
	expect(parseFloat(getComputedStyle(field.element()).fontSize)).toBeGreaterThanOrEqual(16);
});

it.each([
	['rzut.dwg', false, 'file-dwg'],
	['a.XLSX', false, 'file-sheet'],
	['umowa.docx', false, 'file-doc'],
	['oferta.pdf', false, 'file-pdf'],
	['f.mp4', false, 'file-video'],
	['z.jpg', false, 'file-image'],
	['bez rozszerzenia', false, 'file-text'],
	['pdf', false, 'file-text'],
	['Umowy.pdf', true, 'folder']
])('ikona dla %s', async (name, folder, token) => {
	const { container } = await render(FileIcon, { name, folder });
	const icon = container.querySelector('svg')!;
	expect(icon.classList).toContain(`text-${token}`);
	expect(icon.getAttribute('aria-hidden')).toBe('true');
});
