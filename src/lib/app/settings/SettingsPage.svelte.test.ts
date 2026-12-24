import { Code, ConnectError } from '@connectrpc/connect';
import { beforeEach, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import SettingsTestShell from './SettingsTestShell.svelte';

const fixture = vi.hoisted(() => ({
	api: { getUploadLimits: vi.fn(), getStorageSettings: vi.fn(), updateStorageSettings: vi.fn() },
	clerk: {
		user: { id: 'alice' },
		session: { id: 's1', status: 'active', getToken: async () => 'token' },
		addListener: () => () => {}
	}
}));
const { api } = fixture;
vi.mock('$app/env/public', () => ({ PUBLIC_CLERK_PUBLISHABLE_KEY: 'pk_test_fixture' }));
vi.mock('../auth/clerk.js', () => ({ loadClerk: async () => fixture.clerk }));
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

beforeEach(() => {
	vi.resetAllMocks();
	localStorage.clear();
});

it.each([true, false])('wybiera miejsce i pokazuje największy plik, bez ustawień administratora (administrator: %s)', async (canManage) => {
	api.getUploadLimits.mockResolvedValue({ maxUploadBytes: 100_000_000n, canManage, multipart: { enabled: true, maxFileBytes: 10_000_000_000n } });
	const screen = await render(SettingsTestShell);
	await expect.element(screen.getByText('Największy plik: 10 GB')).toBeVisible();
	await expect.element(screen.getByRole('radio', { name: 'Auto' })).toBeChecked();
	await screen.getByText('RustFS', { exact: true }).click();
	await expect.element(screen.getByRole('radio', { name: 'RustFS' })).toBeChecked();
	expect(localStorage.getItem('unisource-cloud:alice:upload-mode')).toBe('2');
	expect(api.getStorageSettings).not.toHaveBeenCalled();
});

it('po błędzie można wczytać stronę jeszcze raz', async () => {
	api.getUploadLimits.mockRejectedValueOnce(new ConnectError('', Code.PermissionDenied));
	api.getUploadLimits.mockResolvedValue({ maxUploadBytes: 25_000_000n });
	const screen = await render(SettingsTestShell);
	await screen.getByRole('button', { name: 'Spróbuj ponownie' }).click();
	await expect.element(screen.getByText('Największy plik: 25 MB')).toBeVisible();
});
