import { expect, test, type Page } from 'playwright/test';
import { openApp } from './support/app.js';

const settings = {
	revision: '3',
	maxUploadBytes: '2000000000',
	r2LimitBytes: '100000000000',
	rustfsLimitBytes: '20000000000',
	r2MaxCapacityBytes: '5000000000000',
	rustfsMaxCapacityBytes: '100000000000',
	r2UsedBytes: '42000000000',
	rustfsUsedBytes: '13000000000'
};

const ON = { conflicts: true, fakturowniaSearch: true, historyUndo: true };
const anna = '00000000-0000-4000-8000-000000000001';
const policy = (mode: string, maintenanceMessage: string | null = null) => ({ mode, maintenanceMessage });
const change = (revision: number, fields: object) => ({
	id: `zmiana-${revision}-${Object.keys(fields)[0]}`,
	revision,
	actorId: anna,
	createdAt: `2026-12-2${revision}T09:30:00Z`,
	...fields
});

/** The administrator functions of UniSourceGO; every person here is made up. */
async function fakeAdminServer(page: Page): Promise<{ sent: { method: string; path: string; version: string | undefined }[] }> {
	const sent: { method: string; path: string; version: string | undefined }[] = [];
	let config = { revision: 3, payload: policy('normal') };
	await page.route('http://localhost:8788/v2/chmura/admin/**', async (route) => {
		const request = route.request();
		const headers = {
			'access-control-allow-origin': '*',
			'access-control-allow-headers': 'authorization, content-type, if-match',
			'access-control-allow-methods': 'GET, PUT, POST, OPTIONS'
		};
		const method = request.method();
		if (method === 'OPTIONS') return route.fulfill({ status: 204, headers });
		const path = new URL(request.url()).pathname.replace('/v2/chmura/admin/', '');
		if (method !== 'GET') sent.push({ method, path, version: request.headers()['if-match'] });
		if (method === 'PUT') config = { revision: 4, payload: request.postDataJSON() };
		const answers: Record<string, object> = {
			'runtime-config': config,
			'feature-flags': { revision: 2, flags: ON },
			'runtime-config/audit': {
				entries: [
					change(3, { payload: policy('normal') }),
					change(2, { payload: policy('maintenance', 'Przerwa do 12:00. Zapisane zmiany nie zginą, wyślą się po powrocie serwera.') })
				]
			},
			'feature-flags/audit': { entries: [change(1, { flags: { ...ON, conflicts: false } })] },
			users: {
				users: [
					{
						userId: anna,
						fullName: 'Anna Przykładowa-Wielonazwiskowa',
						email: 'anna.przykladowa-wielonazwiskowa@example.com',
						role: 'admin',
						status: 'active',
						lastSeenAt: '2026-12-23T18:20:00Z',
						appVersion: '2.4.0'
					},
					{ userId: 'u2', fullName: 'Jan Testowy', email: 'jan@example.com', role: 'member', status: 'disabled' }
				]
			}
		};
		return route.fulfill({ headers, json: answers[path] });
	});
	return { sent };
}

const openAs = (page: Page, canManage: boolean, path = '/') =>
	openApp(page, {
		path,
		answer: (method) => {
			if (method === 'GetUploadLimits') return { maxUploadBytes: '2000000000', canManage };
			if (method === 'GetStorageSettings') return { settings };
			return undefined;
		}
	});

test('administrator otwiera kartę z menu i wraca do listy', async ({ page, isMobile }) => {
	await openAs(page, true);
	if (isMobile) await page.getByRole('button', { name: 'Otwórz menu' }).click();
	await page.getByRole('link', { name: 'Administracja' }).click();
	await expect(page).toHaveURL('/admin');
	await expect(page.getByRole('heading', { level: 1, name: 'Administracja' })).toBeVisible();
	await expect(page.getByRole('button', { name: 'Szukaj', exact: true })).toHaveCount(0);

	await page.getByRole('main').getByRole('link', { name: 'Magazyn' }).click();
	await expect(page).toHaveURL('/admin/magazyn');
	await expect(page.getByRole('heading', { level: 1, name: 'Magazyn' })).toBeVisible();
	await expect(page.getByRole('textbox', { name: 'Limit R2 (GB)' })).toHaveValue('100');

	if (isMobile) await page.getByRole('link', { name: 'Wróć do: Administracja' }).click();
	else await page.getByRole('main').getByRole('link', { name: 'Administracja' }).click();
	await expect(page).toHaveURL('/admin');
});

test('zwykłe konto nie widzi wejścia, a pod adresem karty dostaje odmowę', async ({ page, isMobile }) => {
	const asked: string[] = [];
	page.on('request', (request) => asked.push(request.url()));
	await openAs(page, false, '/admin/magazyn');
	await expect(page.getByText('Ta strona jest tylko dla administratora.')).toBeVisible();
	if (isMobile) await page.getByRole('button', { name: 'Otwórz menu' }).click();
	await expect(page.getByRole('button', { name: 'Wyloguj' })).toBeVisible();
	// On the desktop the path above the title is the only one.
	await expect(page.getByRole('link', { name: 'Administracja', exact: true })).toHaveCount(isMobile ? 0 : 1);
	expect(asked.filter((url) => url.endsWith('/GetStorageSettings'))).toEqual([]);
});

test('administrator zmienia tryb aplikacji po potwierdzeniu', async ({ page }) => {
	const { sent } = await fakeAdminServer(page);
	await openAs(page, true, '/admin/aplikacja');
	await page.getByRole('radio', { name: /^Tylko odczyt/ }).check();
	await page.getByRole('button', { name: 'Zmień tryb' }).click();
	await expect(page.getByRole('dialog')).toContainText('nie pozwala nic zmienić');
	expect(sent).toEqual([]);
	await page.getByRole('button', { name: 'Zmień u wszystkich' }).click();
	await expect(page.getByText('Zmieniono u wszystkich')).toBeVisible();
	expect(sent).toEqual([{ method: 'PUT', path: 'runtime-config', version: 'revision-3' }]);
	await expect(page.getByRole('radio', { name: /^Tylko odczyt/ })).toBeChecked();
});

test('administrator pobiera budynki dopiero po potwierdzeniu hasłem', async ({ page }) => {
	await openAs(page, true, '/admin/eksport');
	await page.evaluate(() => {
		let confirmed = false;
		Object.assign(window.Clerk!.session!, {
			getToken: async () => (confirmed ? 'potwierdzony' : 'e2e-token'),
			startVerification: async () => ({ status: 'needs_first_factor', supportedFirstFactors: [{ strategy: 'password' }] }),
			attemptFirstFactorVerification: async ({ password }: { password: string }) => {
				if (password !== 'dobre-haslo') throw { errors: [{ code: 'form_password_incorrect' }] };
				confirmed = true;
				return { status: 'complete' };
			}
		});
	});
	await page.route('http://localhost:8788/v2/chmura/admin/buildings/export', (route) => {
		const headers = {
			'access-control-allow-origin': '*',
			'access-control-allow-headers': 'authorization, content-type',
			'access-control-allow-methods': 'POST, OPTIONS',
			'access-control-expose-headers': 'X-Unreadable-Buildings'
		};
		if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
		if (route.request().headers()['authorization'] !== 'Bearer potwierdzony')
			return route.fulfill({ status: 403, headers, json: { error: { code: 'REVERIFICATION_REQUIRED' } } });
		return route.fulfill({ headers: { ...headers, 'x-unreadable-buildings': '0' }, body: 'Budynek;Kody dostępu' });
	});
	await page.getByRole('button', { name: 'Pobierz CSV' }).click();
	const dialog = page.getByRole('dialog', { name: 'Potwierdź, że to Ty' });
	await dialog.getByLabel('Hasło').fill('zle');
	await dialog.getByRole('button', { name: 'Potwierdź i pobierz' }).click();
	await expect(dialog.getByRole('alert')).toHaveText('Hasło jest nieprawidłowe.');
	await dialog.getByLabel('Hasło').fill('dobre-haslo');
	const download = page.waitForEvent('download');
	await dialog.getByRole('button', { name: 'Potwierdź i pobierz' }).click();
	expect((await download).suggestedFilename()).toMatch(/^budynki-\d{4}-\d\d-\d\d\.csv$/);
	await expect(dialog).toHaveCount(0);
	await expect(page.getByText('Pobrano plik z kodami')).toBeVisible();
});

for (const [path, role] of [
	['/admin', 'link'],
	['/admin/magazyn', 'textbox'],
	['/admin/aplikacja', 'radio'],
	['/admin/uzytkownicy', 'listitem'],
	['/admin/eksport', 'button']
] as const)
	test(`${path} mieści się na wąskim telefonie`, async ({ page }) => {
		await page.setViewportSize({ width: 320, height: 700 });
		await fakeAdminServer(page);
		await openAs(page, true, path);
		await expect(page.getByRole('main').getByRole(role).first()).toBeVisible();
		expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
	});
