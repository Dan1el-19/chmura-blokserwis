import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { HomeNetwork } from './home-network.js';

const route = { origin: 'https://s3-lan.example', publicOrigin: 'https://s3.example' };
const file = 'https://s3.example/bucket/a%20b?X-Amz-Signature=1';
const fileAtHome = 'https://s3-lan.example/bucket/a%20b?X-Amz-Signature=1';
const consent = (state: PermissionState) =>
	vi.spyOn(navigator.permissions, 'query').mockResolvedValue({ state } as PermissionStatus);
const server = vi.spyOn(globalThis, 'fetch');

beforeEach(() => {
	localStorage.clear();
	server.mockReset().mockImplementation(async () => new Response());
	consent('granted');
});
afterEach(() => vi.useRealTimers());

it('po sprawdzeniu zamienia tylko adres serwera, a adresu R2 nie rusza', async () => {
	const home = new HomeNetwork();
	expect(home.address(file)).toBe(file);
	expect(await home.connect(route)).toBe(true);
	expect(home.address(file)).toBe(fileAtHome);
	expect(home.address('https://r2.example/part?x=1')).toBe('https://r2.example/part?x=1');
});

it('bez wcześniejszej zgody niczego nie sprawdza, więc przeglądarka nie pyta', async () => {
	expect(await new HomeNetwork().check()).toBe(false);
	await new HomeNetwork().connect(route);
	server.mockClear();
	consent('prompt');
	expect(await new HomeNetwork().check()).toBe(false);
	expect(server).not.toHaveBeenCalled();
});

it('pamięta drogę po przeładowaniu, a poza domem wraca do tunelu', async () => {
	await new HomeNetwork().connect(route);
	const later = new HomeNetwork();
	expect(await later.check()).toBe(true);
	expect(later.address(file)).toBe(fileAtHome);
	vi.useFakeTimers({ now: Date.now() + 60_000, toFake: ['Date'] });
	server.mockRejectedValue(new TypeError('Failed to fetch'));
	expect(await later.check()).toBe(false);
	expect(later.address(file)).toBe(file);
});

it('przed wysłaniem pyta w nowej przeglądarce, ale tylko raz', async () => {
	consent('prompt');
	server.mockRejectedValue(new TypeError('Failed to fetch'));
	const home = new HomeNetwork();
	expect(await home.enter(route)).toBe(false);
	expect(await home.enter(route)).toBe(false);
	expect(server).toHaveBeenCalledTimes(1);
	server.mockImplementation(async () => new Response());
	const next = new HomeNetwork();
	expect(await next.enter(route)).toBe(true);
	expect(next.address(file)).toBe(fileAtHome);
});

it('nie pyta przed wysłaniem, gdy dostęp odebrano albo serwer nie podał drogi', async () => {
	expect(await new HomeNetwork().enter(undefined)).toBe(false);
	consent('denied');
	expect(await new HomeNetwork().enter(route)).toBe(false);
	expect(server).not.toHaveBeenCalled();
});

it('zgoda na jedną wizytę wystarcza do końca tej wizyty', async () => {
	consent('prompt');
	const home = new HomeNetwork();
	await home.connect(route);
	vi.useFakeTimers({ now: Date.now() + 60_000, toFake: ['Date'] });
	expect(await home.check()).toBe(true);
	home.failed();
	expect(await home.check()).toBe(true);
	expect(await new HomeNetwork().check()).toBe(false);
});

it('po udanym wysłaniu nie sprawdza drogi od nowa', async () => {
	const home = new HomeNetwork();
	await home.connect(route);
	vi.useFakeTimers({ now: Date.now() + 60_000, toFake: ['Date'] });
	home.worked();
	server.mockClear();
	expect(await home.check()).toBe(true);
	expect(server).not.toHaveBeenCalled();
});

it('po błędzie wysyłania od razu wraca do tunelu', async () => {
	const home = new HomeNetwork();
	await home.connect(route);
	home.failed();
	expect(home.address(file)).toBe(file);
});

it('po błędzie wysyłania sam sprawdza sieć domową po chwili', async () => {
	const home = new HomeNetwork();
	await home.connect(route);
	vi.useFakeTimers();
	home.failed();
	expect(home.ready).toBe(false);
	await vi.advanceTimersByTimeAsync(10_000);
	expect(home.address(file)).toBe(fileAtHome);
});
