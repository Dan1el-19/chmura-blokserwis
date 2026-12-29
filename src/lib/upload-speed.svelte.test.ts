import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { UploadSpeed } from './upload-speed.svelte.js';

let speed: UploadSpeed;
beforeEach(() => {
	vi.useFakeTimers();
	speed = new UploadSpeed();
});
afterEach(() => vi.useRealTimers());

function send(milliseconds: number, bytesPerSecond: number, atHome = false) {
	for (let sent = 0; sent < milliseconds; sent += 100) {
		speed.add(bytesPerSecond / 10, atHome);
		vi.advanceTimersByTime(100);
	}
}

it('podaje średnią z ostatnich sekund i spada, gdy nic nie idzie', () => {
	speed.add(1_000, false);
	expect(speed.bytesPerSecond).toBeUndefined();
	send(6_000, 10_000_000);
	expect(speed.bytesPerSecond! / 10_000_000).toBeCloseTo(1, 1);
	send(6_000, 2_000_000);
	expect(speed.bytesPerSecond! / 2_000_000).toBeCloseTo(1, 1);
	vi.advanceTimersByTime(6_000);
	expect(speed.bytesPerSecond).toBe(0);
});

it('nie wlicza przerw między plikami, a po dłuższej przerwie znika', () => {
	send(1_000, 8_000_000);
	speed.pause();
	vi.advanceTimersByTime(1_500);
	expect(speed.bytesPerSecond! / 8_000_000).toBeCloseTo(1, 1);
	send(1_000, 8_000_000);
	expect(speed.bytesPerSecond! / 8_000_000).toBeCloseTo(1, 1);
	speed.pause();
	vi.advanceTimersByTime(2_000);
	expect(speed.bytesPerSecond).toBeUndefined();
});

it('po zmianie drogi liczy od nowa', () => {
	send(3_000, 100_000_000, true);
	expect(speed.atHome).toBe(true);
	send(1_000, 5_000_000, false);
	expect(speed.atHome).toBe(false);
	expect(speed.bytesPerSecond! / 5_000_000).toBeCloseTo(1, 0);
});
