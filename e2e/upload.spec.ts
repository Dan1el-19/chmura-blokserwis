import { expect, test, type Locator, type Page } from 'playwright/test';
import { closeSync, ftruncateSync, mkdtempSync, openSync, rmSync, writeSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { file, folder, openApp } from './support/app.js';

const entries = [folder('Umowy', { id: 'umowy' }), file('Plan.pdf'), folder('Zdjęcia', { id: 'zdjecia' })];
const row = (page: Page, name: string) => page.getByRole('row', { name });
const status = (page: Page) => page.getByRole('status').last();
const text = (name: string) => ({ name, mimeType: 'text/plain', buffer: Buffer.from('treść') });
const choose = async (page: Page, files: Parameters<Locator['setInputFiles']>[0]) => {
	const chooser = page.waitForEvent('filechooser');
	await page.getByRole('button', { name: 'Dodaj' }).click();
	await page.getByRole('menuitem', { name: 'Prześlij pliki' }).click();
	await (await chooser).setFiles(files);
};
const drop = async (page: Page, target: Locator, names: string[]) => {
	const dataTransfer = await page.evaluateHandle((names) => {
		const transfer = new DataTransfer();
		for (const name of names) transfer.items.add(new File(['treść'], name));
		return transfer;
	}, names);
	await target.dispatchEvent('dragover', { dataTransfer });
	return () => target.dispatchEvent('drop', { dataTransfer });
};

test('wybrane pliki trafiają do otwartego folderu, także po przejściu gdzie indziej', async ({ page, isMobile }) => {
	await openApp(page, { entries, path: '/?folder=umowy', delay: (method) => (method === 'PUT' ? 700 : 0) });
	await expect(page.getByText('Ten folder jest pusty.')).toBeVisible();
	await choose(page, [text('Aneks.txt'), text('Protokół.txt')]);
	const card = page.getByRole('button', { name: /^Przesyłanie/ });
	await expect(card).toBeVisible();
	await page.getByRole('link', { name: isMobile ? 'Wróć do: Pliki wspólne' : 'Pliki wspólne' }).first().click();
	await expect(row(page, 'Plan')).toBeVisible();
	await expect(status(page)).toHaveText('Przesłano: 2');
	await expect(card).toHaveCount(0);
	await page.goBack();
	await expect(row(page, 'Aneks')).toBeVisible();
	await expect(row(page, 'Protokół')).toBeVisible();
});

test('pliki upuszczone na stronę i na folder', async ({ page, isMobile }) => {
	test.skip(isMobile, 'przeciąganie jest tylko na komputerze');
	await openApp(page, { entries });
	await expect(row(page, 'Plan')).toBeVisible();
	const onPage = await drop(page, page.getByRole('main'), ['Oferta.txt']);
	await expect(page.getByText('Upuść, aby przesłać do: Pliki wspólne')).toBeVisible();
	await onPage();
	await expect(row(page, 'Oferta')).toBeVisible();
	await expect(status(page)).toHaveText('Przesłano: 1');

	const onFolder = await drop(page, row(page, 'Umowy'), ['Aneks.txt']);
	await expect(page.getByText('Upuść, aby przesłać')).toHaveCount(0);
	const request = page.waitForRequest(/CreateUpload$/);
	await onFolder();
	expect((await request).postDataJSON()).toMatchObject({ parentId: 'umowy', name: 'Aneks.txt' });
});

test('zajęta nazwa czeka na decyzję, a reszta idzie dalej', async ({ page }) => {
	await openApp(page, { entries });
	await choose(page, [text('Plan.pdf'), text('Zdjęcia'), text('Nowy.txt')]);
	const dialog = page.getByRole('dialog', { name: 'Ta nazwa jest już zajęta' });
	await expect(dialog).toContainText('Plan.pdf');
	await page.keyboard.press('Escape');
	await expect(dialog).toContainText('Folder Zdjęcia');
	await expect(dialog.getByRole('button', { name: 'Zastąp' })).toHaveCount(0);
	await dialog.getByRole('button', { name: 'Zachowaj oba' }).click();
	await expect(dialog).toHaveCount(0);
	await expect(row(page, 'Zdjęcia (1)')).toBeVisible();
	await expect(row(page, 'Nowy')).toBeVisible();

	await page.getByRole('button', { name: /^Potrzebna decyzja/ }).click();
	await page.getByRole('button', { name: 'Zdecyduj' }).click();
	const request = page.waitForRequest(/CreateUpload$/);
	await dialog.getByRole('button', { name: 'Zastąp' }).click();
	expect((await request).postDataJSON()).toMatchObject({ replaceEntryId: 'Plan.pdf', replaceExpectedRevision: 1 });
});

test('zamykanie karty ostrzega tylko w trakcie wysyłania, a po wylogowaniu nie ma śladu nazw', async ({ page, isMobile }) => {
	await openApp(page, { entries, delay: (method) => (method === 'PUT' ? 4000 : 0) });
	await expect(row(page, 'Plan')).toBeVisible();
	const asksBeforeClosing = () =>
		page.evaluate(() => !window.dispatchEvent(new Event('beforeunload', { cancelable: true })));
	expect(await asksBeforeClosing()).toBe(false);
	await choose(page, [text('Tajne.txt')]);
	await expect(page.getByRole('button', { name: /^Przesyłanie/ })).toBeVisible();
	expect(await asksBeforeClosing()).toBe(true);
	if (isMobile) await page.getByRole('button', { name: 'Otwórz menu' }).click();
	await page.getByRole('button', { name: 'Wyloguj' }).click();
	await expect(page.getByRole('heading', { name: 'Zaloguj się' })).toBeVisible();
	await expect(page.getByText('Tajne')).toHaveCount(0);
	expect(await asksBeforeClosing()).toBe(false);
});

const PART = 32 * 1024 * 1024;
const LARGE = PART * 3 + 1;

const directories: string[] = [];
test.afterEach(() => directories.splice(0).forEach((directory) => rmSync(directory, { recursive: true })));

/** A large file made of zeros, which takes no room on the disk. Chromium cannot open a path with Polish letters here. */
function sparse(firstByte: number): string {
	const directory = mkdtempSync(join(tmpdir(), 'chmura-'));
	directories.push(directory);
	const path = join(directory, 'Film.bin');
	const handle = openSync(path, 'w');
	writeSync(handle, Buffer.from([firstByte]));
	ftruncateSync(handle, LARGE);
	closeSync(handle);
	return path;
}

/** The part of the API that takes a large file in pieces. */
function multipart() {
	type Part = { partNumber: number; sizeBytes: string; sha256Hex: string; md5Base64?: string };
	let begun: Record<string, unknown> = {};
	let parts: Part[] = [];
	let state = 1;
	const targets: number[] = [];
	const operations = new Map<number, { operationId: string; md5Base64: string }>();
	const confirmed = new Set<number>();
	const session = () => ({
		id: 'duzy',
		spaceId: begun.spaceId,
		name: begun.name,
		sizeBytes: begun.sizeBytes,
		protocol: 1,
		manifestFingerprintHex: begun.manifestFingerprintHex,
		state,
		revision: '1',
		attemptId: 'a1',
		attemptNumber: 1,
		storageLocation: 1,
		readyForParts: true
	});
	const partOf = ({ partNumber, sizeBytes, sha256Hex }: Part) => {
		const operation = operations.get(partNumber);
		return {
			partNumber,
			state: confirmed.has(partNumber) ? 3 : 1,
			sizeBytes,
			sha256Hex: operation ? sha256Hex : '',
			sha256Origin: confirmed.has(partNumber) ? 2 : operation ? 1 : 0,
			md5Base64: operation?.md5Base64 ?? '',
			etag: '',
			generation: operation ? '1' : '0',
			operationId: operation?.operationId ?? ''
		};
	};
	const answer = (method: string, body: Record<string, unknown>): object | undefined => {
		const part = parts.find((item) => item.partNumber === body.partNumber)!;
		switch (method) {
			case 'GetUploadLimits':
				return {
					maxUploadBytes: '100000000',
					multipart: { enabled: true, maxFileBytes: '10000000000', partSizeBytes: String(PART), maxParallelParts: 2, protocol: 'MULTIPART_V1' }
				};
			case 'BeginMultipartUpload':
				begun = body;
				parts = body.manifestParts as Part[];
				return { session: session(), partSizeBytes: String(PART), maxParallelParts: 2 };
			case 'GetMultipartUpload':
				return { session: session(), parts: parts.map(partOf), nextPartNumberCursor: 0, hasMoreParts: false };
			case 'GetMultipartPartTarget':
				targets.push(part.partNumber);
				operations.set(part.partNumber, { operationId: String(body.requestId), md5Base64: String(body.md5Base64) });
				return {
					session: session(),
					part: partOf(part),
					target: { url: `http://localhost:8787/cel/${part.partNumber}`, headers: {} }
				};
			case 'ConfirmMultipartPart':
				confirmed.add(part.partNumber);
				return { session: session(), part: partOf(part) };
			case 'CompleteMultipartUpload':
				state = 4;
				return { session: session() };
			case 'CancelMultipartUpload':
				state = 5;
				return { session: session() };
		}
	};
	return { answer, targets, confirmed, state: () => state };
}

test('duży plik: wstrzymanie, dokończenie po przeładowaniu i zły plik', async ({ page, isMobile }) => {
	test.skip(isMobile, 'to samo co na komputerze, a plik ma 100 MB');
	test.setTimeout(60_000);
	const right = sparse(0);
	const wrong = sparse(1);
	const server = multipart();
	let puts = 0;
	await openApp(page, { entries, answer: server.answer, delay: (method) => (method === 'PUT' && ++puts > 1 ? 3000 : 0) });
	await expect(row(page, 'Plan')).toBeVisible();
	await choose(page, right);
	await page.getByRole('button', { name: /^Przesyłanie/ }).click();
	await expect.poll(() => server.confirmed.size, { timeout: 20_000 }).toBe(1);
	await page.getByRole('button', { name: 'Wstrzymaj' }).click();
	await expect(page.getByRole('dialog')).toContainText('Wstrzymane');
	const before = [...server.confirmed];

	await page.reload();
	await page.getByRole('button', { name: /^Przerwane przesyłanie/ }).click();
	const again = page.getByLabel('Wybierz ten sam plik: Film.bin');
	await again.setInputFiles(wrong);
	await expect(page.getByRole('dialog')).toContainText('To nie jest ten sam plik.');
	server.targets.length = 0;
	puts = -100;
	await again.setInputFiles(right);
	await expect(status(page)).toHaveText('Przesłano: 1', { timeout: 20_000 });
	expect(server.targets.toSorted()).toEqual([1, 2, 3, 4].filter((part) => !before.includes(part)));
	expect(server.state()).toBe(4);
});

test('ponowne dodanie przerwanego pliku pozwala go dokończyć', async ({ page, isMobile }) => {
	test.skip(isMobile, 'to samo co na komputerze, a plik ma 100 MB');
	test.setTimeout(60_000);
	const film = sparse(0);
	const server = multipart();
	let puts = 0;
	await openApp(page, { entries, answer: server.answer, delay: (method) => (method === 'PUT' && ++puts > 1 ? 3000 : 0) });
	await expect(row(page, 'Plan')).toBeVisible();
	await choose(page, film);
	await page.getByRole('button', { name: /^Przesyłanie/ }).click();
	await expect.poll(() => server.confirmed.size, { timeout: 20_000 }).toBe(1);
	await page.getByRole('button', { name: 'Wstrzymaj' }).click();
	await expect(page.getByRole('dialog')).toContainText('Wstrzymane');
	const before = [...server.confirmed];

	await page.reload();
	await expect(page.getByRole('button', { name: /^Przerwane przesyłanie/ })).toBeVisible();
	await choose(page, film);
	const dialog = page.getByRole('dialog', { name: 'Ten plik nie został przesłany do końca' });
	await expect(dialog.getByRole('button', { name: 'Wyślij od nowa' })).toBeVisible();
	server.targets.length = 0;
	puts = -100;
	await dialog.getByRole('button', { name: 'Dokończ' }).click();
	await expect(status(page)).toHaveText('Przesłano: 1', { timeout: 20_000 });
	expect(server.targets.toSorted()).toEqual([1, 2, 3, 4].filter((part) => !before.includes(part)));
});

test('duży plik można anulować', async ({ page, isMobile }) => {
	test.skip(isMobile, 'to samo co na komputerze, a plik ma 100 MB');
	const server = multipart();
	await openApp(page, { entries, answer: server.answer, delay: (method) => (method === 'PUT' ? 5000 : 0) });
	await expect(row(page, 'Plan')).toBeVisible();
	await choose(page, sparse(0));
	await page.getByRole('button', { name: /^Przesyłanie/ }).click();
	await expect.poll(() => server.targets.length, { timeout: 20_000 }).toBeGreaterThan(0);
	await page.getByRole('button', { name: 'Anuluj: Film.bin' }).click();
	await expect.poll(() => server.state()).toBe(5);
	await expect(page.getByRole('dialog')).toContainText('Anulowano');
	await page.getByRole('button', { name: 'Wyczyść zakończone' }).click();
	await expect(page.getByRole('dialog')).toContainText('Nic się teraz nie przesyła.');
});
