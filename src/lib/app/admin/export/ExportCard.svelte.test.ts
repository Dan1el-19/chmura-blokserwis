import { Code, ConnectError } from '@connectrpc/connect';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import AdminTestShell from '../AdminTestShell.svelte';

const fixture = vi.hoisted(() => ({
	adminFetch: vi.fn(),
	session: {
		id: 's1',
		status: 'active',
		getToken: vi.fn(),
		startVerification: vi.fn(),
		attemptFirstFactorVerification: vi.fn(),
		verifyWithPasskey: vi.fn()
	},
	setActive: vi.fn()
}));
const { adminFetch, session } = fixture;
vi.mock('$app/env/public', () => ({ PUBLIC_CLERK_PUBLISHABLE_KEY: 'pk_test_fixture' }));
vi.mock('../../auth/clerk.js', () => ({
	loadClerk: async () => ({
		user: { id: 'alice', organizationMemberships: [{ organization: { id: 'o1', name: 'Przykład' } }] },
		session: fixture.session,
		addListener: () => () => {},
		setActive: fixture.setActive
	})
}));
vi.mock('#lib/api.js', () => ({
	setSessionTokenProvider: vi.fn(),
	adminFetch: fixture.adminFetch,
	adminRequest: vi.fn(),
	catalog: {},
	identity: {},
	trash: {},
	shareLinks: {},
	multipartUploads: {},
	uploads: {},
	storageSettings: { getUploadLimits: async () => ({ maxUploadBytes: 1n, canManage: true }) }
}));

const file = (unreadable = 0) => new Response('Budynek;Kody', { headers: { 'X-Unreadable-Buildings': String(unreadable) } });
const refusal = (message: string, code: Code) => new ConnectError(message, code);

/** Files the page gave to the browser to save. */
let saved: { name: string; text: Promise<string> }[];
beforeEach(() => {
	vi.resetAllMocks();
	saved = [];
	session.getToken.mockResolvedValue('token');
	const blobs = new Map<string, Blob>();
	vi.spyOn(URL, 'createObjectURL').mockImplementation((blob) => {
		blobs.set('blob:plik', blob as Blob);
		return 'blob:plik';
	});
	vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
		saved.push({ name: this.download, text: blobs.get(this.href)!.text() });
	});
});
afterEach(() => vi.restoreAllMocks());

const open = async () => {
	const screen = await render(AdminTestShell, { card: 'eksport' });
	const xlsx = screen.getByRole('button', { name: 'Pobierz XLSX' });
	await expect.element(xlsx).toBeVisible();
	return { screen, xlsx, csv: screen.getByRole('button', { name: 'Pobierz CSV' }) };
};

it('pobiera wybrany format i nic nie wysyła wcześniej', async () => {
	const { screen, xlsx, csv } = await open();
	expect(adminFetch).not.toHaveBeenCalled();
	adminFetch.mockImplementation(async () => file());
	await csv.click();
	await expect.element(screen.getByText('Pobrano plik z kodami')).toBeVisible();
	expect(adminFetch).toHaveBeenLastCalledWith('buildings/export', { method: 'POST', body: { format: 'csv' } });
	expect(saved[0].name).toMatch(/^budynki-\d{4}-\d\d-\d\d\.csv$/);
	await expect(saved[0].text).resolves.toBe('Budynek;Kody');

	await xlsx.click();
	await expect.poll(() => saved.length).toBe(2);
	expect(saved[1].name).toMatch(/\.xlsx$/);
});

it('gdy logowanie jest stare, prosi o hasło i potem sam kończy pobieranie', async () => {
	const { screen, xlsx } = await open();
	adminFetch.mockRejectedValueOnce(refusal('REVERIFICATION_REQUIRED', Code.PermissionDenied)).mockImplementation(async () => file());
	session.startVerification.mockResolvedValue({ status: 'needs_first_factor', supportedFirstFactors: [{ strategy: 'password' }] });
	session.attemptFirstFactorVerification.mockResolvedValue({ status: 'complete' });
	await xlsx.click();
	await expect.element(screen.getByRole('dialog', { name: 'Potwierdź, że to Ty' })).toBeVisible();
	expect(saved).toEqual([]);
	await screen.getByLabelText('Hasło').fill('dobre');
	await screen.getByRole('button', { name: 'Potwierdź i pobierz' }).click();
	await expect.poll(() => saved.length).toBe(1);
	expect(saved[0].name).toMatch(/\.xlsx$/);
	await expect.element(screen.getByRole('dialog')).not.toBeInTheDocument();
});

it('zamknięcie okna niczego nie pobiera', async () => {
	const { screen, csv } = await open();
	adminFetch.mockRejectedValue(refusal('REVERIFICATION_REQUIRED', Code.PermissionDenied));
	session.startVerification.mockResolvedValue({ status: 'needs_first_factor', supportedFirstFactors: [{ strategy: 'password' }] });
	await csv.click();
	await screen.getByRole('button', { name: 'Anuluj' }).click();
	await expect.element(screen.getByRole('dialog')).not.toBeInTheDocument();
	expect(adminFetch).toHaveBeenCalledTimes(1);
	expect(saved).toEqual([]);
	await expect.element(csv).toBeEnabled();
});

it('konto bez hasła i klucza dowiaduje się, co zrobić', async () => {
	const { screen, csv } = await open();
	adminFetch.mockRejectedValue(refusal('REVERIFICATION_REQUIRED', Code.PermissionDenied));
	session.startVerification.mockResolvedValue({ status: 'needs_first_factor', supportedFirstFactors: [] });
	await csv.click();
	await expect.element(screen.getByText(/Wyloguj się i zaloguj ponownie/)).toBeVisible();
	await expect.element(screen.getByRole('button', { name: 'Potwierdź i pobierz' })).not.toBeInTheDocument();
});

it('mówi, ilu budynków kodów nie udało się odczytać', async () => {
	const { screen, xlsx } = await open();
	adminFetch.mockImplementation(async () => file(2));
	await xlsx.click();
	await expect.element(screen.getByRole('alert')).toMatchTextContent('Nie udało się odczytać kodów. Liczba budynków: 2.');
	expect(saved).toHaveLength(1);
});

it.each([
	[refusal('RATE_LIMITED', Code.ResourceExhausted), 'Za dużo pobrań. Spróbuj ponownie za kilkanaście minut.'],
	[refusal('PERMISSION_DENIED', Code.PermissionDenied), 'Serwer nie rozpoznaje tego konta jako administratora.'],
	[refusal('', Code.Unavailable), 'Brak połączenia z serwerem. Sprawdź internet i spróbuj ponownie.']
])('odmowa: %s', async (error, text) => {
	const { screen, csv } = await open();
	adminFetch.mockRejectedValue(error);
	await csv.click();
	await expect.element(screen.getByRole('alert')).toMatchTextContent(text);
	await expect.element(csv).toBeEnabled();
	expect(saved).toEqual([]);
});

it('bez wybranej organizacji pozwala ją wybrać i kończy pobieranie', async () => {
	const { screen, csv } = await open();
	adminFetch.mockRejectedValueOnce(refusal('ORGANIZATION_REQUIRED', Code.PermissionDenied)).mockImplementation(async () => file());
	await csv.click();
	await screen.getByRole('button', { name: 'Wybierz Przykład' }).click();
	await expect.poll(() => saved.length).toBe(1);
	expect(fixture.setActive).toHaveBeenCalledWith({ organization: 'o1' });
});
