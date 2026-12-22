import { expect, test, type Page } from 'playwright/test';
import { openApp } from './support/app.js';

const fitsWidth = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);

for (const colorScheme of ['light', 'dark'] as const) {
	for (const width of [320, 390, 1440]) {
		test(`logowanie mieści się na ekranie: ${width}, ${colorScheme}`, async ({ page }) => {
			await page.emulateMedia({ colorScheme });
			await page.setViewportSize({ width, height: 800 });
			await openApp(page, { signedIn: false });
			await expect(page.getByRole('heading', { name: 'Zaloguj się' })).toBeVisible();
			expect(await fitsWidth(page)).toBe(true);
			for (const target of await page.locator('button, input').all()) {
				expect((await target.boundingBox())!.height).toBeGreaterThanOrEqual(44);
			}
		});
	}
}

test('hasło, kod z nowego urządzenia i wejście do plików', async ({ page }) => {
	await openApp(page, { signedIn: false, path: '/' });
	const email = page.getByLabel('E-mail');
	const password = page.getByLabel('Hasło');
	await expect(email).toHaveAttribute('autocomplete', 'username webauthn');
	await expect(password).toHaveAttribute('autocomplete', 'current-password');

	await email.fill('anna@example.com');
	await password.fill('zle-haslo');
	await password.press('Enter');
	await expect(page.getByRole('alert')).toHaveText('E-mail lub hasło jest nieprawidłowe.');
	await expect(email).toHaveValue('anna@example.com');

	await password.fill('dobre-haslo');
	await password.press('Enter');
	const code = page.getByLabel('Kod z wiadomości');
	await expect(code).toBeFocused();
	await expect(code).toHaveAttribute('autocomplete', 'one-time-code');
	await expect(page.getByText('anna@example.com')).toBeVisible();
	expect(await fitsWidth(page)).toBe(true);

	await code.fill('000000');
	await code.press('Enter');
	await expect(page.getByRole('alert')).toHaveText('Kod jest nieprawidłowy lub wygasł.');
	await code.fill('123456');
	await code.press('Enter');
	await expect(page.getByRole('heading', { name: 'Pliki wspólne' })).toBeVisible();
});

test('zmiana hasła prosi o kod i nowe hasło', async ({ page }) => {
	await openApp(page, { signedIn: false });
	await page.getByLabel('E-mail').fill('anna@example.com');
	await page.getByRole('button', { name: 'Nie pamiętam hasła' }).click();
	await expect(page.getByLabel('Kod z wiadomości')).toBeFocused();
	await expect(page.getByLabel('Nowe hasło')).toHaveAttribute('autocomplete', 'new-password');
	await page.getByRole('button', { name: 'Wróć' }).click();
	await expect(page.getByLabel('E-mail')).toHaveValue('anna@example.com');
});

test('bez obsługi kluczy dostępu nie ma ich przycisku', async ({ page }) => {
	await page.addInitScript(() => Object.defineProperty(window, 'PublicKeyCredential', { value: undefined }));
	await openApp(page, { signedIn: false });
	await expect(page.getByRole('button', { name: 'Zaloguj przez Google' })).toBeVisible();
	await expect(page.getByRole('button', { name: 'Użyj klucza dostępu' })).toHaveCount(0);
});

test('powrót z Google kończy logowanie w Chmurze', async ({ page }) => {
	await openApp(page, { signedIn: false, path: '/logowanie/google?powrot=%2Fpersonal' });
	await expect.poll(() => page.evaluate(() => window.clerkCalls)).toEqual([
		{
			method: 'handleRedirectCallback',
			params: expect.objectContaining({
				transferable: false,
				signInUrl: '/?logowanie=google',
				signInForceRedirectUrl: '/personal'
			})
		}
	]);
	await expect(page.getByLabel('Hasło')).toHaveCount(0);
});

test('powrót z Google nie prowadzi na obcą stronę', async ({ page }) => {
	await openApp(page, { signedIn: false, path: '/logowanie/google?powrot=https%3A%2F%2Fexample.com' });
	await expect
		.poll(() => page.evaluate(() => (window.clerkCalls[0]?.params as { signInForceRedirectUrl?: string })?.signInForceRedirectUrl))
		.toBe('/');
});
