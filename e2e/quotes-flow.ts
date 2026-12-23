import { readFile } from 'node:fs/promises';
import { expect, type Download, type Page } from 'playwright/test';

async function checkPDF(download: Download, minimumBytes: number): Promise<void> {
	const bytes = await readFile(await download.path());
	expect(bytes.length).toBeGreaterThanOrEqual(minimumBytes);
	expect(bytes.subarray(0, 5).toString()).toBe('%PDF-');
}

type Options = {
	fixture: string;
	title: string;
	expectedScope?: string | RegExp;
	minimumPDFBytes?: number;
	generateAI?: boolean;
};

/** One quote from a sheet to two approved versions, on a real quotes server. Returns its id. */
export async function runQuoteFlow(
	page: Page,
	{ fixture, title, expectedScope, minimumPDFBytes = 5, generateAI = true }: Options
): Promise<string> {
	const button = (name: string) => page.getByRole('main').getByRole('button', { name, exact: true });
	const step = page.getByRole('navigation', { name: 'Etapy wyceny' }).locator('[aria-current=step]');

	await page.goto('/wyceny/nowa');
	await page.getByLabel('Plik XLSX').setInputFiles(fixture);
	await expect(page).toHaveURL(/\/wyceny\/[0-9a-f-]{36}\?step=/);
	const quoteId = new URL(page.url()).pathname.split('/').at(-1)!;
	await expect(step).toHaveAccessibleName('Sprawdź dane', { timeout: 30_000 });
	await expect(page.getByRole('list', { name: 'Pozycje' })).toContainText('Kamera');
	await page.reload();
	await expect(step).toHaveAccessibleName('Sprawdź dane');

	await button('Edytuj pozycje').click();
	await page.getByLabel('Nazwa wyceny', { exact: true }).fill(title);
	await page.getByLabel('Klient', { exact: true }).fill('Przykładowy klient');
	await button('Dodaj część').click();
	await page.getByLabel('Nagłówek części 1').fill('Prace');
	await page.getByLabel('Treść części 1').fill('Montaż kamery');
	await button('Zapisz i wróć').click();
	await button('Dalej: dane wyceny').click();

	if (generateAI) {
		await button('Przygotuj opis rozwiązania').click();
		const proposal = page.getByRole('region', { name: 'Propozycja opisu' });
		await expect(proposal).toBeVisible({ timeout: 95_000 });
		if (expectedScope) await expect(proposal).toContainText(expectedScope);
		await page.reload();
		await expect(proposal).toBeVisible();
		await page.getByLabel('Co chcesz zmienić?').fill('Skróć opis.');
		const correction = page.waitForResponse((response) => response.url().endsWith('/SendQuoteAgentMessage') && response.status() === 200);
		await page.getByRole('button', { name: 'Wyślij wiadomość' }).click();
		await correction;
		await page.getByText('Cała rozmowa').click();
		await expect(page.getByRole('region', { name: 'Rozmowa z asystentem' })).toContainText('Skróć opis.');
		await expect(proposal).toBeVisible({ timeout: 30_000 });
		await button('Zastosuj propozycję').click();
	} else await button('Kontynuuj bez AI').click();

	await expect(page.getByRole('group', { name: 'Strona 1' })).toBeVisible({ timeout: 30_000 });
	await button('Zatwierdź wycenę').click();
	const number = page.getByText(/^W\/\d{3,}\/\d{4}$/);
	await expect(number).toBeVisible();
	const quoteNumber = await number.innerText();
	const pdf = button('Pobierz numerowany PDF');
	await expect(pdf).toBeEnabled({ timeout: 30_000 });
	const first = page.waitForEvent('download');
	await pdf.click();
	await checkPDF(await first, minimumPDFBytes);

	await button('Edytuj').click();
	await page.getByLabel('Nazwa wyceny', { exact: true }).fill(`${title}, druga wersja`);
	await button('Zapisz i wróć').click();
	const revise = button('Zatwierdź nową wersję');
	await expect(revise).toBeEnabled({ timeout: 30_000 });
	await revise.click();
	await expect(page).toHaveURL(/step=summary/);
	await expect(page.getByText(quoteNumber, { exact: true })).toBeVisible();
	await page.reload();
	await expect(page.getByText(quoteNumber, { exact: true })).toBeVisible();
	await expect(pdf).toBeEnabled({ timeout: 30_000 });
	const second = page.waitForEvent('download');
	await pdf.click();
	await checkPDF(await second, minimumPDFBytes);
	return quoteId;
}
