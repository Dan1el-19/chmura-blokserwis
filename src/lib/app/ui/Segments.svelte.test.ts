import { expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import SegmentsTestShell from './SegmentsTestShell.svelte';

async function open(off?: string) {
	const onchange = vi.fn();
	const screen = await render(SegmentsTestShell, { onchange, off });
	const group = screen.getByRole('radiogroup').element();
	await expect.poll(() => group.querySelector('[data-lift]')).not.toBeNull();
	const point = (name: string) => {
		const label = screen.getByRole('radio', { name }).element().closest('label')!;
		const box = label.getBoundingClientRect();
		return { label, x: box.x + box.width / 2, y: box.y + box.height / 2 };
	};
	return { screen, onchange, point };
}

it('kliknięcie wybiera raz, a ponowne kliknięcie tego samego nic nie zmienia', async () => {
	const { screen, onchange } = await open();
	await screen.getByText('R2', { exact: true }).click();
	await screen.getByText('R2', { exact: true }).click();
	expect(onchange.mock.calls).toEqual([['r2']]);
});

it('po kliknięciu strzałki wybierają dalej', async () => {
	const { screen, onchange } = await open();
	await screen.getByText('R2', { exact: true }).click();
	await userEvent.keyboard('{ArrowRight}');
	expect(onchange.mock.calls).toEqual([['r2'], ['rustfs']]);
	await expect.element(screen.getByRole('radio', { name: 'RustFS' })).toHaveFocus();
});

it('przerwany gest wraca do poprzedniej opcji', async () => {
	const { screen, onchange, point } = await open();
	const [auto, last] = [point('Auto'), point('RustFS')];
	// A made-up pointer cannot be captured.
	auto.label.setPointerCapture = () => {};
	const send = (type: string, x: number) =>
		auto.label.dispatchEvent(
			new PointerEvent(type, { bubbles: true, pointerId: 7, isPrimary: true, button: 0, clientX: x, clientY: auto.y })
		);
	send('pointerdown', auto.x);
	send('pointermove', last.x);
	await expect.poll(() => getComputedStyle(last.label).fontWeight).toBe('600');
	send('pointercancel', last.x);
	await expect.poll(() => getComputedStyle(auto.label).fontWeight).toBe('600');
	expect(onchange).not.toHaveBeenCalled();
	await expect.element(screen.getByRole('radio', { name: 'Auto' })).toBeChecked();
});

it('niedostępnej opcji nie wybiera kliknięcie, strzałka ani przeciągnięcie', async () => {
	const { screen, onchange, point } = await open('rustfs');
	await expect.element(screen.getByRole('radio', { name: 'RustFS' })).toBeDisabled();
	const [auto, last] = [point('Auto'), point('RustFS')];
	await userEvent.click(last.label, { force: true });
	expect(onchange).not.toHaveBeenCalled();
	auto.label.setPointerCapture = () => {};
	for (const [type, x] of [['pointerdown', auto.x], ['pointermove', last.x], ['pointerup', last.x]] as const)
		auto.label.dispatchEvent(
			new PointerEvent(type, { bubbles: true, pointerId: 7, isPrimary: true, button: 0, clientX: x, clientY: auto.y })
		);
	expect(onchange.mock.calls).toEqual([['r2']]);
	await userEvent.keyboard('{ArrowRight}');
	expect(onchange.mock.calls).toEqual([['r2'], ['auto']]);
});
