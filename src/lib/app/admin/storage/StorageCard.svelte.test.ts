import { Code, ConnectError } from '@connectrpc/connect';
import { beforeEach, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import AdminTestShell from '../AdminTestShell.svelte';

const fixture = vi.hoisted(() => ({
	api: { getUploadLimits: vi.fn(), getDirectUploadStatus: vi.fn(), getStorageSettings: vi.fn(), updateStorageSettings: vi.fn() },
	clerk: {
		user: { id: 'alice' },
		session: { id: 's1', status: 'active', getToken: async () => 'token' },
		addListener: () => () => {}
	}
}));
const { api } = fixture;
vi.mock('$app/env/public', () => ({ PUBLIC_CLERK_PUBLISHABLE_KEY: 'pk_test_fixture' }));
vi.mock('../../auth/clerk.js', () => ({ loadClerk: async () => fixture.clerk }));
vi.mock('#lib/api.js', () => ({
	setSessionTokenProvider: vi.fn(),
	catalog: {},
	identity: {},
	trash: {},
	shareLinks: {},
	multipartUploads: {},
	uploads: {},
	storageSettings: fixture.api
}));

const settings = {
	revision: 3n,
	maxUploadBytes: 25_000_000n,
	r2LimitBytes: 90_000_000_001n,
	rustfsLimitBytes: 1_500_000_000n,
	r2MaxCapacityBytes: 100_000_000_000n,
	rustfsMaxCapacityBytes: 10_000_000_000n,
	r2UsedBytes: 10_000_000_000n,
	rustfsUsedBytes: 500_000_000n
};

beforeEach(() => {
	vi.resetAllMocks();
	localStorage.clear();
	api.getUploadLimits.mockResolvedValue({ maxUploadBytes: 25_000_000n, canManage: true });
	api.getDirectUploadStatus.mockResolvedValue({ available: true });
	api.getStorageSettings.mockResolvedValue({ settings });
	api.updateStorageSettings.mockImplementation(async (request) => ({ settings: { ...settings, ...request, revision: 4n } }));
});

const open = async () => {
	const screen = await render(AdminTestShell, { card: 'magazyn' });
	const field = (label: string) => screen.getByRole('textbox', { name: label });
	const save = screen.getByRole('button', { name: 'Zapisz limity' });
	await expect.element(field('Limit R2 (GB)')).toBeVisible();
	return { screen, field, save };
};

it('zamienia na bajty bez utraty dokładności i wysyła numer wersji', async () => {
	const { screen, field, save } = await open();
	await expect.element(save).toBeDisabled();
	await expect.element(field('Limit R2 (GB)')).toHaveValue('90,000000001');
	await expect.element(screen.getByText('Zajęte 10 GB')).toBeVisible();
	await field('Limit RustFS (GB)').fill('1,25');
	await field('Największy plik (MB)').fill('12.5');
	await save.click();
	await expect.element(screen.getByText('Zapisano ustawienia')).toBeVisible();
	expect(api.updateStorageSettings.mock.calls[0][0]).toMatchObject({
		expectedRevision: 3n,
		maxUploadBytes: 12_500_000n,
		r2LimitBytes: 90_000_000_001n,
		rustfsLimitBytes: 1_250_000_000n
	});
	await expect.element(save).toBeDisabled();
	await expect.poll(() => api.getUploadLimits.mock.calls.length).toBe(2);
});

it('pokazuje błąd przy właściwym polu i nic nie wysyła', async () => {
	const { screen, field, save } = await open();
	const largest = field('Największy plik (MB)');
	for (const text of ['10000,001', '', '-1', 'dużo', '1,2,3']) {
		await largest.fill(text);
		await expect.element(largest).toHaveAttribute('aria-invalid', 'true');
		await expect.element(save).toBeDisabled();
	}
	await expect.element(screen.getByText('Wpisz liczbę od 0 do 10 000.')).toBeVisible();
	await expect.element(field('Limit R2 (GB)')).not.toHaveAttribute('aria-invalid');
	for (const text of ['0', '10 000']) {
		await largest.fill(text);
		await expect.element(save).toBeEnabled();
	}
});

it('po zmianie przez inną osobę wczytuje jej wartości i nie wysyła ponownie', async () => {
	const { screen, field, save } = await open();
	await field('Limit RustFS (GB)').fill('2');
	api.getStorageSettings.mockResolvedValue({ settings: { ...settings, revision: 4n, rustfsLimitBytes: 7_000_000_000n } });
	api.updateStorageSettings.mockRejectedValueOnce(new ConnectError('', Code.Aborted));
	await save.click();
	await expect.element(screen.getByRole('alert')).toMatchTextContent('Ktoś zmienił limity');
	await expect.element(field('Limit RustFS (GB)')).toHaveValue('7');
	expect(api.updateStorageSettings).toHaveBeenCalledTimes(1);
	await field('Limit RustFS (GB)').fill('8');
	await save.click();
	await expect.poll(() => api.updateStorageSettings.mock.lastCall?.[0].expectedRevision).toBe(4n);
});

it('ostrzega, gdy limit jest niższy niż zajęte miejsce', async () => {
	const { screen, field } = await open();
	const warning = screen.getByText(/Limit jest niższy niż zajęte miejsce/);
	await expect.element(warning).not.toBeInTheDocument();
	await field('Limit R2 (GB)').fill('9');
	await expect.element(warning).toBeVisible();
	await field('Limit R2 (GB)').fill('');
	await expect.element(warning).not.toBeInTheDocument();
});

it('niezapisane wartości zostają po przejściu na inną stronę', async () => {
	const { screen, field } = await open();
	await field('Największy plik (MB)').fill('17');
	await screen.rerender({ card: 'magazyn', visible: false });
	await screen.rerender({ card: 'magazyn', visible: true });
	await expect.element(field('Największy plik (MB)')).toHaveValue('17');
});

it('po błędzie można wczytać limity jeszcze raz', async () => {
	api.getStorageSettings.mockRejectedValueOnce(new ConnectError('', Code.InvalidArgument));
	const screen = await render(AdminTestShell, { card: 'magazyn' });
	await screen.getByRole('button', { name: 'Spróbuj ponownie' }).click();
	await expect.element(screen.getByRole('textbox', { name: 'Limit R2 (GB)' })).toBeVisible();
});

it('zapamiętuje, gdzie zapisywać nowe pliki tego konta', async () => {
	const { screen } = await open();
	await expect.element(screen.getByRole('radio', { name: 'Auto' })).toBeChecked();
	await screen.getByText('Direct', { exact: true }).click();
	await expect.element(screen.getByRole('radio', { name: 'Direct' })).toBeChecked();
	expect(localStorage.getItem('unisource-cloud:alice:upload-mode')).toBe('2');
	expect(api.updateStorageSettings).not.toHaveBeenCalled();
});

it('gdy serwer nie odpowiada, wyszarza Direct i mówi dlaczego', async () => {
	api.getDirectUploadStatus.mockResolvedValue({ available: false });
	const { screen } = await open();
	await expect.element(screen.getByRole('radio', { name: 'Direct' })).toBeDisabled();
	await expect.element(screen.getByRole('radio', { name: 'R2' })).toBeEnabled();
	await expect.element(screen.getByText('Serwer jest nieosiągalny, więc Direct jest teraz niedostępny.')).toBeVisible();
});

it('zapisany wybór Direct zostaje, a przy wyłączonym serwerze jest ostrzeżenie', async () => {
	localStorage.setItem('unisource-cloud:alice:upload-mode', '2');
	api.getDirectUploadStatus.mockResolvedValue({ available: false });
	const { screen } = await open();
	await expect.element(screen.getByText(/Nowe pliki nie zostaną wysłane/)).toBeVisible();
	await expect.element(screen.getByRole('radio', { name: 'Direct' })).toBeChecked();
	await screen.getByText('Auto', { exact: true }).click();
	await expect.element(screen.getByText(/Nowe pliki nie zostaną wysłane/)).not.toBeInTheDocument();
	expect(localStorage.getItem('unisource-cloud:alice:upload-mode')).toBe('3');
});

it('gdy stanu serwera nie da się sprawdzić, Direct można wybrać', async () => {
	api.getDirectUploadStatus.mockRejectedValue(new ConnectError('', Code.Unimplemented));
	const { screen } = await open();
	await expect.poll(() => api.getDirectUploadStatus.mock.calls.length).toBeGreaterThan(0);
	await expect.element(screen.getByRole('radio', { name: 'Direct' })).toBeEnabled();
});

it('po wybraniu Direct w domu mówi, że pliki omijają tunel, a poza domem pozwala sprawdzić jeszcze raz', async () => {
	const homeNetwork = { origin: 'https://s3-lan.example', publicOrigin: 'https://s3.example' };
	api.getDirectUploadStatus.mockResolvedValue({ available: true, homeNetwork });
	const answer = vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Failed to fetch'));
	const { screen } = await open();
	// Nothing reaches for the home network, and so the browser does not ask, before the choice.
	expect(answer).not.toHaveBeenCalled();
	await screen.getByText('Direct', { exact: true }).click();
	await expect.element(screen.getByText('Pliki idą na serwer przez internet.')).toBeVisible();
	answer.mockResolvedValue(new Response());
	await screen.getByRole('button', { name: 'Sprawdź sieć domową' }).click();
	await expect.element(screen.getByText(/Jesteś w sieci domowej/)).toBeVisible();
	expect(answer.mock.calls.map(([url]) => url)).toEqual(Array(2).fill('https://s3-lan.example/health'));
	answer.mockRestore();
});

it('mówi, że serwer odmówił', async () => {
	api.getStorageSettings.mockRejectedValue(new ConnectError('', Code.PermissionDenied));
	const screen = await render(AdminTestShell, { card: 'magazyn' });
	await expect.element(screen.getByRole('alert')).toMatchTextContent('Serwer nie rozpoznaje tego konta jako administratora');
});
