import { Code, ConnectError } from '@connectrpc/connect';
import { beforeEach, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import AdminTestShell from '../AdminTestShell.svelte';

const fixture = vi.hoisted(() => ({
	adminRequest: vi.fn(),
	clerk: {
		user: { id: 'alice' },
		session: { id: 's1', status: 'active', getToken: async () => 'token' },
		addListener: () => () => {}
	}
}));
vi.mock('$app/env/public', () => ({ PUBLIC_CLERK_PUBLISHABLE_KEY: 'pk_test_fixture' }));
vi.mock('../../auth/clerk.js', () => ({ loadClerk: async () => fixture.clerk }));
vi.mock('#lib/api.js', () => ({
	setSessionTokenProvider: vi.fn(),
	adminRequest: fixture.adminRequest,
	catalog: {},
	identity: {},
	trash: {},
	shareLinks: {},
	multipartUploads: {},
	uploads: {},
	storageSettings: { getUploadLimits: async () => ({ maxUploadBytes: 1n, canManage: true }) }
}));

beforeEach(() => {
	vi.resetAllMocks();
});

it('pokazuje osoby po nazwie, z rolą, stanem konta i aktywnością', async () => {
	fixture.adminRequest.mockResolvedValue({
		users: [
			{ userId: 'u2', fullName: 'Łucja Przykład', email: 'lucja@example.com', role: 'member', status: 'disabled', lastSeenAt: null },
			{
				userId: 'u1',
				fullName: 'Anna Przykład',
				email: 'anna@example.com',
				role: 'admin',
				status: 'active',
				lastSeenAt: '2026-12-24T10:00:00Z',
				appVersion: '1.2.3'
			},
			{ userId: 'u3', fullName: '', email: 'zenon@example.com', role: 'member', status: 'active' }
		]
	});
	const screen = await render(AdminTestShell, { card: 'uzytkownicy' });
	const rows = screen.getByRole('listitem');
	await expect.element(rows.nth(0)).toMatchTextContent(/Anna Przykład.*Administrator.*anna@example\.com.*Ostatnio.*wersja 1\.2\.3/);
	await expect.element(rows.nth(1)).toMatchTextContent(/Łucja Przykład.*Bez aplikacji na telefonie.*Konto wyłączone/);
	await expect.element(rows.nth(2)).toMatchTextContent('zenon@example.com');
	await expect.element(rows.nth(2)).not.toMatchTextContent('Administrator');
});

it('mówi, że serwer odmówił', async () => {
	fixture.adminRequest.mockRejectedValue(new ConnectError('PERMISSION_DENIED', Code.PermissionDenied));
	const screen = await render(AdminTestShell, { card: 'uzytkownicy' });
	await expect.element(screen.getByRole('alert')).toMatchTextContent('Serwer nie rozpoznaje tego konta jako administratora');
});
