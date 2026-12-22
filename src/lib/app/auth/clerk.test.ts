import { afterEach, expect, it, vi } from 'vitest';
import { clerkScriptUrl, loadClerk } from './clerk.js';

const key = `pk_test_${btoa('clerk.example.com$')}`;
type FakeScript = { src: string; crossOrigin: string; dataset: Record<string, string>; onload(): void; onerror(): void; remove(): void };

afterEach(() => vi.unstubAllGlobals());

it('bierze skrypt z domeny zapisanej w kluczu', () => {
	expect(clerkScriptUrl(key)).toBe('https://clerk.example.com/npm/@clerk/clerk-js@6.50.6/dist/clerk.browser.js');
	expect(() => clerkScriptUrl('sk_test_x')).toThrow('Nieprawidłowy klucz publikowalny Clerk.');
	expect(() => clerkScriptUrl(`pk_test_${btoa('zly.pl/x$')}`)).toThrow('Nieprawidłowy klucz publikowalny Clerk.');
});

it('wczytuje skrypt raz naraz, a po błędzie pozwala spróbować ponownie', async () => {
	const scripts: FakeScript[] = [];
	const window: { Clerk?: { load: () => Promise<void> } } = {};
	vi.stubGlobal('window', window);
	vi.stubGlobal('document', {
		createElement: () => ({ dataset: {}, remove() {} }),
		head: { appendChild: (script: FakeScript) => scripts.push(script) }
	});

	const failed = [loadClerk(key), loadClerk(key)];
	expect(scripts).toHaveLength(1);
	expect(scripts[0]).toMatchObject({ src: clerkScriptUrl(key), crossOrigin: 'anonymous', dataset: { clerkPublishableKey: key } });
	scripts[0].onerror();
	for (const attempt of failed) await expect(attempt).rejects.toThrow('Nie udało się wczytać logowania.');

	const next = loadClerk(key);
	expect(scripts).toHaveLength(2);
	const clerk = { load: vi.fn().mockResolvedValue(undefined) };
	window.Clerk = clerk;
	scripts[1].onload();
	expect(await next).toBe(clerk);
	expect(clerk.load).toHaveBeenCalledTimes(1);
});
