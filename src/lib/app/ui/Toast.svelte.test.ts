import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import Toast from './Toast.svelte';
import { Toasts } from './toast.svelte.js';

beforeEach(() => vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] }));
afterEach(() => vi.useRealTimers());

it('zwykły komunikat znika sam, a z „Cofnij” czeka', () => {
	const toasts = new Toasts();
	toasts.show('Zapisano');
	vi.advanceTimersByTime(3500);
	expect(toasts.current).toBeNull();
	toasts.show('Zapisano');
	toasts.show('W koszu: 1', () => {});
	vi.advanceTimersByTime(60_000);
	expect(toasts.current?.text).toBe('W koszu: 1');
});

it('„Cofnij” działa raz i zamyka komunikat', async () => {
	vi.useRealTimers();
	const toasts = new Toasts();
	const undo = vi.fn();
	const screen = await render(Toast, { toasts });
	toasts.show('W koszu: 1', undo);
	await expect.element(screen.getByRole('status')).toMatchTextContent('W koszu: 1');
	await screen.getByRole('button', { name: 'Cofnij' }).click();
	expect(undo).toHaveBeenCalledTimes(1);
	expect(toasts.current).toBeNull();
});
