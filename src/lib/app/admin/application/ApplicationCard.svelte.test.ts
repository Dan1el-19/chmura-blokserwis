import { Code, ConnectError } from '@connectrpc/connect';
import { beforeEach, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import AdminTestShell from '../AdminTestShell.svelte';

const fixture = vi.hoisted(() => ({
	adminRequest: vi.fn(),
	setActive: vi.fn(),
	clerk: {
		user: { id: 'alice', organizationMemberships: [{ organization: { id: 'org-1', name: 'Przykład' } }] },
		session: { id: 's1', status: 'active', getToken: async () => 'token' },
		addListener: () => () => {},
		setActive: (params: unknown) => fixture.setActive(params)
	}
}));
const { adminRequest } = fixture;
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

const ON = { conflicts: true, fakturowniaSearch: true, historyUndo: true };
const normal = { mode: 'normal', maintenanceMessage: null };
const at = (minute: number) => `2026-12-24T10:0${minute}:00Z`;

let answers: Record<string, unknown>;
let write: (path: string, options: { body: object; revision: number }) => unknown;

beforeEach(() => {
	vi.resetAllMocks();
	answers = {
		'runtime-config': { revision: 3, payload: normal },
		'feature-flags': { revision: 2, flags: ON },
		'runtime-config/audit': {
			entries: [
				{ id: 'p3', revision: 3, actorId: 'u1', payload: normal, createdAt: at(3) },
				{ id: 'p2', revision: 2, actorId: 'u1', payload: { mode: 'read_only', maintenanceMessage: null }, createdAt: at(1) }
			]
		},
		'feature-flags/audit': {
			entries: [{ id: 'f1', revision: 1, actorId: 'obcy', flags: { ...ON, conflicts: false }, createdAt: at(2) }]
		},
		users: { users: [{ userId: 'u1', fullName: 'Anna Przykład', email: 'anna@example.com', role: 'admin', status: 'active' }] }
	};
	write = () => ({});
	adminRequest.mockImplementation(async (path: string, options: { method?: string; body: object; revision: number }) =>
		options.method ? write(path, options) : answers[path]
	);
});

const writes = () => adminRequest.mock.calls.filter(([, options]) => options.method);
const open = async () => {
	const screen = await render(AdminTestShell, { card: 'aplikacja' });
	await expect.element(screen.getByRole('radio', { name: /^Normalny/ })).toBeChecked();
	return screen;
};

it('zmienia tryb dopiero po potwierdzeniu', async () => {
	const screen = await open();
	await expect.element(screen.getByRole('button', { name: 'Zmień tryb' })).toBeDisabled();
	await screen.getByRole('radio', { name: /^Przerwa techniczna/ }).click();
	await screen.getByRole('textbox', { name: /Komunikat/ }).fill('  Wracamy o 12  ');
	await screen.getByRole('button', { name: 'Zmień tryb' }).click();
	const dialog = screen.getByRole('dialog');
	await expect.element(dialog).toMatchTextContent('Przerwa techniczna, komunikat: „Wracamy o 12”');
	await expect.element(dialog).toMatchTextContent('Synchronizacja i zapisywanie stoją');
	expect(writes()).toEqual([]);

	const payload = { mode: 'maintenance', maintenanceMessage: 'Wracamy o 12' };
	answers['runtime-config'] = { revision: 4, payload };
	await screen.getByRole('button', { name: 'Zmień u wszystkich' }).click();
	await expect.element(screen.getByText('Zmieniono u wszystkich')).toBeVisible();
	expect(writes()).toEqual([['runtime-config', { method: 'PUT', body: payload, revision: 3 }]]);
	await expect.element(screen.getByRole('button', { name: 'Zmień tryb' })).toBeDisabled();
	await expect.element(screen.getByRole('radio', { name: /^Przerwa techniczna/ })).toBeChecked();
});

it('po anulowaniu nic nie wysyła', async () => {
	const screen = await open();
	await screen.getByRole('checkbox', { name: /^Konflikty/ }).click();
	await screen.getByRole('button', { name: 'Zmień funkcje' }).click();
	await screen.getByRole('button', { name: 'Anuluj' }).click();
	await expect.element(screen.getByRole('dialog')).not.toBeInTheDocument();
	expect(writes()).toEqual([]);
	await expect.element(screen.getByRole('checkbox', { name: /^Konflikty/ })).not.toBeChecked();
});

it('wyłącza funkcję z numerem wersji funkcji', async () => {
	const screen = await open();
	await screen.getByRole('checkbox', { name: /^Cofanie zmian/ }).click();
	await screen.getByRole('button', { name: 'Zmień funkcje' }).click();
	await expect.element(screen.getByRole('dialog')).toMatchTextContent('Wyłączone: Cofanie zmian');
	await screen.getByRole('button', { name: 'Zmień u wszystkich' }).click();
	await expect.poll(writes).toEqual([['feature-flags', { method: 'PUT', body: { ...ON, historyUndo: false }, revision: 2 }]]);
});

it('historia jest wspólna, ma autora i przywraca starszą wersję', async () => {
	const screen = await open();
	const rows = screen.getByRole('listitem');
	await expect.element(rows.nth(0)).toMatchTextContent(/Normalny.*Anna Przykład/);
	await expect.element(rows.nth(1)).toMatchTextContent('Wyłączone: Konflikty');
	await expect.element(rows.nth(1)).not.toMatchTextContent('obcy');
	await expect.element(rows.nth(0).getByRole('button')).not.toBeInTheDocument();
	await rows.nth(2).getByRole('button', { name: 'Przywróć' }).click();
	await expect.element(screen.getByRole('dialog')).toMatchTextContent('Tylko odczyt');
	await screen.getByRole('button', { name: 'Zmień u wszystkich' }).click();
	await expect.poll(writes).toEqual([['runtime-config/rollback', { method: 'POST', body: { targetRevision: 2 }, revision: 3 }]]);
});

it('po zmianie przez inną osobę pokazuje jej wersję i nie wysyła ponownie', async () => {
	write = () => {
		answers['runtime-config'] = { revision: 4, payload: { mode: 'local_only', maintenanceMessage: null } };
		throw new ConnectError('CONFLICT', Code.Aborted);
	};
	const screen = await open();
	await screen.getByRole('radio', { name: /^Tylko odczyt/ }).click();
	await screen.getByRole('button', { name: 'Zmień tryb' }).click();
	await screen.getByRole('button', { name: 'Zmień u wszystkich' }).click();
	await expect.element(screen.getByRole('alert')).toMatchTextContent('Ktoś zmienił ustawienia');
	await expect.element(screen.getByRole('radio', { name: /^Tylko na telefonie/ })).toBeChecked();
	expect(writes()).toHaveLength(1);
});

it('mówi, gdy zmiana działa, ale nie ma jej w historii', async () => {
	write = () => {
		throw new ConnectError('PUBLISHED_AUDIT_FAILED', Code.Internal);
	};
	const screen = await open();
	await screen.getByRole('radio', { name: /^Tylko odczyt/ }).click();
	await screen.getByRole('button', { name: 'Zmień tryb' }).click();
	await screen.getByRole('button', { name: 'Zmień u wszystkich' }).click();
	await expect.element(screen.getByText('Zmieniono u wszystkich, ale bez wpisu w historii')).toBeVisible();
});

it('za długiego komunikatu nie da się wysłać; polska litera liczy się podwójnie', async () => {
	const screen = await open();
	await screen.getByRole('radio', { name: /^Przerwa techniczna/ }).click();
	const message = screen.getByRole('textbox', { name: /Komunikat/ });
	await message.fill('ą'.repeat(251));
	await expect.element(message).toHaveAttribute('aria-invalid', 'true');
	await expect.element(screen.getByRole('button', { name: 'Zmień tryb' })).toBeDisabled();
	await message.fill('ą'.repeat(250));
	await expect.element(screen.getByRole('button', { name: 'Zmień tryb' })).toBeEnabled();
});

it('prosi o wybór organizacji i po nim wczytuje dane', async () => {
	adminRequest.mockRejectedValue(new ConnectError('ORGANIZATION_REQUIRED', Code.PermissionDenied));
	const screen = await render(AdminTestShell, { card: 'aplikacja' });
	const choose = screen.getByRole('button', { name: 'Wybierz Przykład' });
	await expect.element(choose).toBeVisible();
	adminRequest.mockImplementation(async (path: string) => answers[path]);
	await choose.click();
	expect(fixture.setActive).toHaveBeenCalledWith({ organization: 'org-1' });
	await expect.element(screen.getByRole('radio', { name: /^Normalny/ })).toBeChecked();
});

it('mówi, że serwer odmówił', async () => {
	adminRequest.mockRejectedValue(new ConnectError('PERMISSION_DENIED', Code.PermissionDenied));
	const screen = await render(AdminTestShell, { card: 'aplikacja' });
	await expect.element(screen.getByRole('alert')).toMatchTextContent('Serwer nie rozpoznaje tego konta jako administratora');
});
