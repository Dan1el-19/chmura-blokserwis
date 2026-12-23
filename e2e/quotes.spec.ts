import { expect, test, type Page } from 'playwright/test';
import { openApp } from './support/app.js';
import { FakeQuotes, line, quote } from './support/quotes.js';

const list = (page: Page) => page.getByRole('list', { name: 'Wyceny' }).getByRole('listitem');
const button = (page: Page, name: string | RegExp) => page.getByRole('main').getByRole('button', { name, exact: true });
const step = (page: Page) => page.getByRole('navigation', { name: 'Etapy wyceny' }).locator('[aria-current=step]');
const field = (page: Page, name: string) => page.getByRole('textbox', { name, exact: true });
const saved = (page: Page, text: string) => page.getByRole('status').filter({ hasText: new RegExp(`^${text}$`) });
const xlsx = (name = 'arkusz.xlsx', size = 10) => ({ name, mimeType: 'application/octet-stream', buffer: Buffer.alloc(size) });

async function open(page: Page, path: string, quotes = new FakeQuotes([quote('q1')])): Promise<FakeQuotes> {
	await quotes.install(page);
	await openApp(page, { path });
	return quotes;
}

test.describe('lista', () => {
	test('Wyceny stoją w menu przed koszem i pokazują numer albo szkic', async ({ page, isMobile }) => {
		await open(page, '/', new FakeQuotes([
			quote('q1', { number: 'W/013/2026', currentRevision: 1n }, { title: 'Monitoring garażu' }),
			quote('q2', {}, { title: 'Rampa', client: '' })
		]));
		if (isMobile) await page.getByRole('button', { name: 'Otwórz menu' }).click();
		const links = page.getByRole('navigation', { name: 'Główna nawigacja' }).getByRole('link');
		await expect(links).toHaveText(['Pliki wspólne', 'Pliki prywatne', 'Wyceny', 'Kosz']);
		await links.filter({ hasText: 'Wyceny' }).click();
		await expect(page.getByRole('heading', { level: 1, name: 'Wyceny' })).toBeVisible();
		await expect(list(page).first()).toContainText('Monitoring garażu');
		await expect(list(page).first()).toContainText('W/013/2026');
		await expect(list(page).first()).toContainText('8 gru');
		await expect(list(page).first()).toContainText('3 510,00 zł'.replaceAll(' ', '\u00a0').replace('\u00a0zł', ' zł'));
		await expect(list(page).last()).toContainText('Szkic');
	});

	test('archiwum ma własny adres, więc działa Wstecz', async ({ page }) => {
		await open(page, '/wyceny', new FakeQuotes([quote('q1'), quote('q2', { archived: true }, { title: 'Dawna' })]));
		await expect(list(page)).toHaveCount(1);
		await page.getByText('Archiwum', { exact: true }).click();
		await expect(page).toHaveURL('/wyceny?archiwum=1');
		await expect(list(page)).toContainText('Dawna');
		await page.goBack();
		await expect(list(page)).toContainText('Domofon w bramie');
	});

	test('dalsze wyceny dochodzą przy przewijaniu', async ({ page }) => {
		await open(page, '/wyceny', new FakeQuotes(Array.from({ length: 45 }, (_, index) => quote(`q${index}`))));
		await expect(list(page).first()).toBeVisible();
		await expect(async () => {
			await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
			await list(page).last().scrollIntoViewIfNeeded();
			await expect(list(page)).toHaveCount(45, { timeout: 300 });
		}).toPass();
	});

	test('na telefonie każdy wiersz ma dwie równe linie, a powiększony tekst nie ściska klienta', async ({ page, isMobile }) => {
		test.skip(!isMobile, 'układ telefonu');
		await page.setViewportSize({ width: 360, height: 640 });
		await open(page, '/wyceny', new FakeQuotes([
			quote('q1', {}, { title: 'Rampa' }),
			quote('q2', { number: 'W/013/2026', currentRevision: 1n }, { title: 'Monitoring parkingu i sześciu klatek schodowych', client: 'Wspólnota Mieszkaniowa Zgierska 210', lines: [line('Panel', '1', '1234567,89')] }),
			quote('q3', {}, { title: 'Brama', client: '', lines: [] }),
			...Array.from({ length: 12 }, (_, index) => quote(`r${index}`))
		]));
		const box = async (row: number, text: string | RegExp) => (await list(page).nth(row).getByText(text).boundingBox())!;
		await expect(list(page)).toHaveCount(15);
		const heights = await list(page).evaluateAll((rows) => rows.map((row) => row.getBoundingClientRect().height));
		expect(new Set(heights).size).toBe(1);
		const [client, price, menu] = [await box(1, /Wspólnota/), await box(1, /zł/), (await list(page).nth(1).getByRole('button').boundingBox())!];
		expect(client.x + client.width).toBeLessThanOrEqual(price.x);
		expect(price.x + price.width).toBeLessThanOrEqual(menu.x);

		await page.addStyleTag({ content: 'html { font-size: 150% }' });
		expect((await box(1, /Wspólnota/)).width).toBeGreaterThan(110);
		expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);

		// The last quote can be moved above the button that adds one.
		await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
		const [last, add] = [(await list(page).last().boundingBox())!, (await page.getByRole('link', { name: 'Nowa wycena' }).boundingBox())!];
		expect(last.y + last.height).toBeLessThan(add.y);
	});

	test('pusta lista, awaria i ponowna próba', async ({ page }) => {
		const quotes = new FakeQuotes();
		quotes.failures.set('ListQuotes', { code: 'invalid_argument', message: 'x' });
		await open(page, '/wyceny', quotes);
		const again = button(page, 'Spróbuj ponownie');
		await expect(again).toBeVisible({ timeout: 15_000 });
		quotes.failures.clear();
		await again.click();
		await expect(page.getByText('Nie ma tu wycen.')).toBeVisible();
	});

	test('zła organizacja: wybór i lista bez przeładowania', async ({ page }) => {
		const quotes = await new FakeQuotes([quote('q1')]).install(page);
		quotes.failures.set('ListQuotes', { code: 'permission_denied', message: 'Blokserwis organization required' });
		await openApp(page, { path: '/wyceny', organizations: ['Firma A'] });
		const choose = button(page, 'Wybierz Firma A');
		await expect(choose).toBeVisible({ timeout: 15_000 });
		quotes.failures.clear();
		await choose.click();
		await expect(list(page)).toHaveCount(1);
		expect(await page.evaluate(() => window.clerkCalls)).toContainEqual({ method: 'setActive', params: { organization: 'org-Firma A' } });
	});

	test('upuszczenie pliku na wyceny niczego nie przesyła', async ({ page, isMobile }) => {
		test.skip(isMobile, 'mysz');
		await open(page, '/wyceny');
		await expect(list(page)).toHaveCount(1);
		const data = await page.evaluateHandle(() => {
			const transfer = new DataTransfer();
			transfer.items.add(new File(['x'], 'Oferta.pdf'));
			return transfer;
		});
		for (const type of ['dragenter', 'dragover', 'drop']) await list(page).first().dispatchEvent(type, { dataTransfer: data });
		await expect(page.getByText('Oferta.pdf')).toHaveCount(0);
	});
});

test.describe('działania na liście', () => {
	const bar = (page: Page) => page.getByRole('toolbar', { name: 'Zaznaczone wyceny' });
	const box = (page: Page, name: string) => page.getByRole('checkbox', { name: `Zaznacz: ${name}` });
	const choose = async (page: Page, menu: string, item: string) => {
		await page.getByRole('button', { name: menu, exact: true }).click();
		await page.getByRole('menuitem', { name: item, exact: true }).click();
	};
	const three = () =>
		new FakeQuotes([
			quote('q1', { number: 'W/013/2026', currentRevision: 1n, workflow: { stage: 'summary' } }, { title: 'Garaż' }),
			quote('q2', { workflow: { stage: 'review' } }, { title: 'Rampa' }),
			quote('q3', {}, { title: 'Brama' })
		]);

	test('menu wiersza: edycja, archiwum z cofnięciem i usunięcie po pytaniu', async ({ page }) => {
		const quotes = await open(page, '/wyceny', three());
		await choose(page, 'Działania: Garaż', 'Edytuj');
		await expect(page).toHaveURL('/wyceny/q1?step=preview&edit=1');
		await expect(button(page, 'Zapisz i wróć')).toBeVisible();
		await page.goBack();

		await choose(page, 'Działania: Rampa', 'Archiwizuj');
		await expect(list(page)).toHaveCount(2);
		await page.getByRole('button', { name: 'Cofnij' }).click();
		await expect(list(page)).toHaveCount(3);

		await choose(page, 'Działania: Garaż', 'Usuń');
		const dialog = page.getByRole('dialog');
		await expect(dialog).toContainText('„Garaż”. Tego nie da się cofnąć.');
		await expect(dialog).toContainText('W/013/2026');
		await dialog.getByRole('button', { name: 'Anuluj' }).click();
		expect(quotes.count('DeleteQuote')).toBe(0);
		await choose(page, 'Działania: Garaż', 'Usuń');
		await dialog.getByRole('button', { name: 'Usuń na zawsze' }).click();
		await expect(dialog).toHaveCount(0);
		await expect(page.getByRole('status')).toHaveText('Usunięto 1 wycenę');
		await expect(list(page)).toHaveCount(2);
	});

	test('zaznaczone wyceny idą razem do archiwum i wracają', async ({ page }) => {
		await open(page, '/wyceny', three());
		await box(page, 'Garaż').click();
		await expect(bar(page)).toContainText('1 zaznaczony');
		await box(page, 'Brama').click({ modifiers: ['Shift'] });
		await expect(bar(page)).toContainText('3 zaznaczone');
		await box(page, 'Rampa').click();
		await bar(page).getByRole('button', { name: 'Archiwizuj' }).click();
		await expect(page.getByRole('status')).toContainText('Do archiwum: 2 wyceny');
		await expect(list(page)).toHaveCount(1);
		await expect(bar(page)).toHaveCount(0);

		await page.getByText('Archiwum', { exact: true }).click();
		await expect(list(page)).toHaveCount(2);
		await box(page, 'Garaż').click();
		await bar(page).getByRole('button', { name: 'Więcej działań' }).click();
		await expect(page.getByRole('menuitem')).toHaveText(['Otwórz', 'Zaznacz wszystko', 'Usuń']);
		await page.getByRole('menuitem', { name: 'Zaznacz wszystko' }).click();
		await bar(page).getByRole('button', { name: 'Przywróć' }).click();
		await expect(page.getByText('Nie ma tu wycen.')).toBeVisible();
	});

	test('wycena zmieniona w innym oknie zostaje, a ponowna próba działa', async ({ page }) => {
		const quotes = await open(page, '/wyceny', three());
		await expect(list(page)).toHaveCount(3);
		quotes.quotes[2].draftVersion = 5n;
		const remove = async () => {
			await choose(page, 'Działania: Brama', 'Usuń');
			await page.getByRole('dialog').getByRole('button', { name: 'Usuń na zawsze' }).click();
		};
		await remove();
		await expect(page.getByRole('status')).toHaveText('Wycena zmieniła się w międzyczasie. Spróbuj ponownie.');
		await expect(list(page)).toHaveCount(3);
		await remove();
		await expect(list(page)).toHaveCount(2);
	});
});

test.describe('import', () => {
	test('zły plik nie tworzy wyceny; arkusz otwiera sprawdzenie, a dane idą dalej', async ({ page }) => {
		const quotes = await open(page, '/wyceny/nowa', new FakeQuotes());
		const input = page.getByLabel('Plik XLSX');
		await input.setInputFiles(xlsx('lista.pdf'));
		await expect(page.getByRole('alert')).toHaveText('Wybierz plik XLSX.');
		await input.setInputFiles(xlsx('duzy.xlsx', 5 * 1024 * 1024 + 1));
		await expect(page.getByRole('alert')).toHaveText('Plik może mieć najwyżej 5 MB.');
		expect(quotes.count('CreateQuote')).toBe(0);
		await expect(page.getByRole('navigation', { name: 'Etapy wyceny' }).getByRole('button').last()).toBeDisabled();

		quotes.sheet = { ...quotes.sheet, warnings: ['source_total_mismatch'], sourceTotal: '700' };
		await input.setInputFiles(xlsx());
		await expect(step(page)).toHaveAccessibleName('Sprawdź dane');
		await expect(page).toHaveURL(/\/wyceny\/wycena-1\?step=review$/);
		await expect(page.getByRole('list', { name: 'Pozycje' }).getByRole('listitem')).toHaveCount(2);
		await expect(page.getByText('Suma pozycji (640 zł) różni się od sumy w arkuszu (700 zł).')).toBeVisible();
		await expect(page.getByText('640,00 zł')).toBeVisible();

		await button(page, 'Edytuj pozycje').click();
		await expect(page.getByText('Wiersz 7 w arkuszu')).toBeVisible();
		await page.getByRole('button', { name: 'Usuń pozycję 1' }).click();
		await expect(page.getByText('Wiersz 7 w arkuszu')).toBeVisible();
		await expect(page.getByText('Wiersz 4 w arkuszu')).toHaveCount(0);
		await button(page, 'Zapisz i wróć').click();
		await expect(page.getByRole('list', { name: 'Pozycje' }).getByRole('listitem')).toHaveCount(1);
		expect(quotes.quotes[0].draft!.lines.map(({ name }) => name)).toEqual(['Zasilacz']);
	});

	test('nierozpoznany arkusz prosi o kolumny', async ({ page }) => {
		const quotes = new FakeQuotes();
		const { sheet } = quotes;
		quotes.sheet = { status: 'failed', errorCode: 'mapping_required' };
		await open(page, '/wyceny/nowa', quotes);
		await page.getByLabel('Plik XLSX').setInputFiles(xlsx());
		await expect(page.getByRole('heading', { name: 'Wskaż kolumny' })).toBeVisible();
		quotes.sheet = sheet;
		await field(page, 'Arkusz').fill('Oferta');
		await page.getByLabel('Ostatni wiersz').fill('20');
		await button(page, 'Przelicz').click();
		await expect(step(page)).toHaveAccessibleName('Sprawdź dane');
		expect(quotes.count('RemapQuoteImport')).toBe(1);
	});

	test('ręcznie: nowa pozycja, kwoty i zapis', async ({ page }) => {
		const quotes = await open(page, '/wyceny/nowa', new FakeQuotes());
		await button(page, 'Wprowadź dane ręcznie').click();
		await button(page, 'Dodaj pozycję').click();
		await expect(field(page, 'Nazwa pozycji 1')).toBeFocused();
		await expect(saved(page, 'Niezapisane zmiany')).toBeVisible();
		await button(page, 'Zapisz i wróć').click();
		await expect(page.getByRole('alert')).toHaveText('Uzupełnij nazwę każdej pozycji.');
		await field(page, 'Nazwa pozycji 1').fill('Kabel');
		await field(page, 'Cena brutto pozycji 1').fill('12,50');
		await field(page, 'Ilość pozycji 1').fill('0');
		const row = page.getByRole('list', { name: 'Pozycje' }).getByRole('listitem');
		await expect(row).toContainText('—');
		await field(page, 'Ilość pozycji 1').fill('2');
		await expect(row).toContainText('25,00 zł');
		await expect(saved(page, 'Zapisano')).toBeVisible();
		expect(quotes.quotes[0].draft!.lines[0]).toMatchObject({ name: 'Kabel', quantity: '2', unitPrice: '12,50' });
		await button(page, 'Zapisz i wróć').click();
		await expect(step(page)).toHaveAccessibleName('Sprawdź dane');
	});
});

test.describe('dane i edycja', () => {
	test('puste pola zatrzymują przejście dalej', async ({ page }) => {
		const quotes = await open(page, '/wyceny/q1?step=details', new FakeQuotes([quote('q1', {}, { client: '' })]));
		await button(page, 'Kontynuuj bez AI').click();
		await expect(page.getByRole('alert')).toHaveText('Uzupełnij nazwę wyceny, klienta i datę.');
		await expect(page.getByLabel('Klient')).toHaveAttribute('aria-invalid', 'true');
		await page.getByLabel('Klient').fill('Zarządca');
		await button(page, 'Kontynuuj bez AI').click();
		await expect(step(page)).toHaveAccessibleName('Podgląd i zatwierdzenie');
		expect(quotes.quotes[0].draft!.client).toBe('Zarządca');
		expect(quotes.count('GenerateQuoteText')).toBe(0);
	});

	test('części opisu zmieniają kolejność, a Wstecz wraca z edycji do kroku', async ({ page }) => {
		const quotes = await open(page, '/wyceny/q1?step=review');
		await button(page, 'Edytuj pozycje').click();
		for (const [index, name] of ['Montaż', 'Uruchomienie'].entries()) {
			await button(page, 'Dodaj część').click();
			await field(page, `Nagłówek części ${index + 1}`).fill(name);
			await field(page, `Treść części ${index + 1}`).fill(`${name} na miejscu`);
		}
		await page.getByRole('button', { name: 'Przenieś część 2 w górę' }).click();
		await expect(field(page, 'Nagłówek części 1')).toHaveValue('Uruchomienie');
		await expect.poll(() => quotes.quotes[0].draft!.scopeSections.map(({ heading }) => heading)).toEqual(['Uruchomienie', 'Montaż']);
		await expect(saved(page, 'Zapisano')).toBeVisible();
		await page.goBack();
		await expect(step(page)).toHaveAccessibleName('Sprawdź dane');
	});

	test('nieudany zapis da się powtórzyć, a wyjście z niezapisanymi zmianami pyta', async ({ page }) => {
		const quotes = await open(page, '/wyceny/q1?step=review&edit=1');
		quotes.failures.set('SaveDraft', { code: 'unavailable', message: 'x' });
		await field(page, 'Klient').fill('Nowy klient');
		await expect(saved(page, 'Nie zapisano')).toBeVisible();
		const back = page.getByRole('link', { name: /Wyceny/ }).last();
		page.once('dialog', (dialog) => dialog.dismiss());
		await back.click();
		await expect(field(page, 'Klient')).toHaveValue('Nowy klient');
		quotes.failures.clear();
		await button(page, 'Ponów zapis').click();
		await expect(saved(page, 'Zapisano')).toBeVisible();
		await back.click();
		await expect(list(page)).toContainText('Domofon w bramie');
	});

	test('zmiana w innym oknie zostawia kopię tekstu', async ({ page }) => {
		const quotes = await open(page, '/wyceny/q1?step=review&edit=1');
		await expect(field(page, 'Klient')).toBeVisible();
		quotes.quotes[0].draftVersion = 5n;
		quotes.quotes[0].draft!.client = 'Z innego okna';
		await field(page, 'Klient').fill('Moja wersja');
		await button(page, 'Wczytaj nowszą wersję').click();
		await expect(field(page, 'Klient')).toHaveValue('Z innego okna');
		await expect(page.getByText('Moja wersja')).toBeVisible();
		await button(page, 'Usuń tę kopię').click();
		await expect(page.getByText('Moja wersja')).toHaveCount(0);
	});

	test('mieści się na najwęższym telefonie, a przyciski nie zasłaniają końca', async ({ page, isMobile }) => {
		test.skip(!isMobile, 'układ telefonu');
		await page.setViewportSize({ width: 320, height: 640 });
		await open(page, '/wyceny/q1?step=review&edit=1', new FakeQuotes([quote('q1', {}, { lines: [line('Panel', '100', '129000,99')] })]));
		const last = button(page, 'Dodaj część');
		await last.scrollIntoViewIfNeeded();
		await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
		expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
		const bar = (await page.getByRole('toolbar', { name: 'Działania' }).boundingBox())!;
		const end = (await last.boundingBox())!;
		expect(end.y + end.height).toBeLessThan(bar.y);
	});
});

test('trwające przesyłanie nie zasłania przycisków wyceny', async ({ page, isMobile }) => {
	test.skip(!isMobile, 'układ telefonu');
	await new FakeQuotes([quote('q1')]).install(page);
	await openApp(page, { delay: (method) => (method === 'PUT' ? 20_000 : 0) });
	await expect(page.getByText('Nie ma tu jeszcze plików.')).toBeVisible();
	const chooser = page.waitForEvent('filechooser');
	await page.getByRole('button', { name: 'Dodaj' }).click();
	await page.getByRole('menuitem', { name: 'Prześlij pliki' }).click();
	await (await chooser).setFiles({ name: 'Plan.pdf', mimeType: 'application/pdf', buffer: Buffer.alloc(10) });
	const card = page.getByRole('button', { name: /^Przesyłanie/ });
	await expect(card).toBeVisible();
	await page.getByRole('button', { name: 'Otwórz menu' }).click();
	await page.getByRole('link', { name: 'Wyceny' }).click();
	await list(page).getByRole('link').click();
	const bar = page.getByRole('toolbar', { name: 'Działania' });
	await expect(bar).toBeVisible();
	await expect
		.poll(async () => {
			const [above, below] = [(await card.boundingBox())!, (await bar.boundingBox())!];
			return above.y + above.height <= below.y;
		})
		.toBe(true);
});

test.describe('asystent', () => {
	test('propozycja, poprawka, zastosowanie i zatwierdzenie', async ({ page }) => {
		const quotes = new FakeQuotes([quote('q1')]);
		quotes.proposals.push({
			status: 'succeeded',
			proposedScopeSections: [{ heading: 'Montaż', body: 'Krótko.' }],
			proposedLineTexts: [{ lineIndex: 0, name: 'Panel wejściowy', description: 'Z kamerą' }]
		});
		await open(page, '/wyceny/q1?step=details', quotes);
		await button(page, 'Przygotuj opis rozwiązania').click();
		const proposal = page.getByRole('region', { name: 'Propozycja opisu' });
		await expect(proposal).toContainText('Wymiana panelu przy bramie.');
		// HTML from the assistant stays text.
		await expect(page.getByText('Przygotowałem <b>propozycję</b>.')).toBeVisible();
		expect(quotes.quotes[0].draft!.scopeSections).toHaveLength(0);

		await page.getByLabel('Co chcesz zmienić?').fill('Skróć opis');
		await page.getByRole('button', { name: 'Wyślij wiadomość' }).click();
		await expect(proposal).toContainText('Krótko.');
		await expect(page.getByLabel('Co chcesz zmienić?')).toHaveValue('');
		await proposal.getByText('Zmiany w pozycjach (1)').click();
		await expect(proposal.getByText('Panel wejściowy')).toBeVisible();
		await proposal.getByText('PDF z tą propozycją').click();
		await expect(proposal.getByRole('group', { name: 'Strona 1' })).toBeVisible();

		await button(page, 'Zastosuj propozycję').click();
		await expect(page.getByText('Zastosowano propozycję')).toBeVisible();
		await expect(step(page)).toHaveAccessibleName('Podgląd i zatwierdzenie');
		await button(page, 'Zatwierdź wycenę').click();
		await expect(page.getByText('Zatwierdzono W/014/2026')).toBeVisible();
		await expect(page).toHaveURL(/step=summary/);
		const download = page.waitForRequest('https://pdf.example/rewizja-1');
		await button(page, 'Pobierz numerowany PDF').click();
		await download;
		expect(quotes.quotes[0].draft!.lines[0]).toMatchObject({ name: 'Panel wejściowy', unitPrice: '1290' });
	});

	test('praca trwa, da się ją zatrzymać i pominąć', async ({ page }) => {
		const quotes = new FakeQuotes([quote('q1')]);
		quotes.endless = true;
		await open(page, '/wyceny/q1?step=details', quotes);
		await button(page, 'Przygotuj opis rozwiązania').click();
		await expect(page.getByText('Asystent przygotowuje opis')).toBeVisible();
		await expect(page.getByText('Piszę o panelu')).toBeVisible();
		await page.getByText('Co zrobił asystent').click();
		await expect(page.getByRole('link', { name: 'Karta panelu' })).toBeVisible();
		await button(page, 'Zatrzymaj').click();
		await expect(page.getByText('Zatrzymano asystenta')).toBeVisible();
		await expect(button(page, 'Spróbuj ponownie')).toBeEnabled();
		await button(page, 'Kontynuuj bez zmian').click();
		await expect(step(page)).toHaveAccessibleName('Podgląd i zatwierdzenie');
		expect(quotes.count('ApplyQuoteText')).toBe(0);
	});

	test('propozycji do starej wersji nie da się zastosować', async ({ page }) => {
		const quotes = await open(page, '/wyceny/q1?step=details');
		await button(page, 'Przygotuj opis rozwiązania').click();
		await expect(page.getByRole('region', { name: 'Propozycja opisu' })).toBeVisible();
		await page.getByRole('navigation', { name: 'Etapy wyceny' }).getByRole('button', { name: 'Dane wyceny' }).click();
		await page.getByLabel('Klient').fill('Inny klient');
		await expect.poll(() => quotes.quotes[0].draft!.client).toBe('Inny klient');
		await page.getByRole('navigation', { name: 'Etapy wyceny' }).getByRole('button', { name: 'Asystent AI' }).click();
		await expect(page.getByText('nie można jej zastosować')).toBeVisible();
		await expect(button(page, 'Zastosuj propozycję')).toHaveCount(0);
		await expect(button(page, 'Spróbuj ponownie')).toBeEnabled();
	});
});

test.describe('dokument', () => {
	test('zatwierdzić można dopiero widoczny PDF; powiększenie zamyka Wstecz', async ({ page }) => {
		const quotes = new FakeQuotes([quote('q1')]);
		let status = 'queued';
		quotes.pdf = () => status;
		await open(page, '/wyceny/q1?step=preview', quotes);
		await expect(page.getByText('Przygotowuję dokument…')).toBeVisible();
		await expect(button(page, 'Zatwierdź wycenę')).toBeDisabled();
		status = 'succeeded';
		await expect(button(page, 'Zatwierdź wycenę')).toBeEnabled();
		await page.getByRole('button', { name: 'Powiększ dokument' }).click();
		await expect(page.getByRole('dialog')).toBeVisible();
		await page.goBack();
		await expect(page.getByRole('dialog')).toHaveCount(0);
		await expect(step(page)).toHaveAccessibleName('Podgląd i zatwierdzenie');
	});

	test('nieudany PDF szkicu można ponowić', async ({ page }) => {
		const quotes = new FakeQuotes([quote('q1')]);
		quotes.pdf = () => 'failed';
		await open(page, '/wyceny/q1?step=preview', quotes);
		await expect(page.getByText('Nie udało się przygotować PDF.')).toBeVisible();
		await button(page, 'Spróbuj ponownie').click();
		await expect(button(page, 'Zatwierdź wycenę')).toBeEnabled();
	});

	test('zmiana zatwierdzonej wyceny daje nową wersję i historię', async ({ page }) => {
		const quotes = new FakeQuotes([quote('q1', { number: 'W/014/2026', currentRevision: 1n })]);
		quotes.pdf = (revision) => (revision === 1n ? 'failed' : 'succeeded');
		await open(page, '/wyceny/q1', quotes);
		await expect(button(page, 'Pobierz numerowany PDF')).toBeDisabled();
		await expect(page.getByText('PDF się nie utworzył')).toBeVisible();
		await button(page, 'Ponów PDF: Wersja 1').click();
		await expect(button(page, 'Pobierz numerowany PDF')).toBeEnabled();
		await button(page, 'Edytuj').click();
		await field(page, 'Klient').fill('Wspólnota Lipowa 6');
		await button(page, 'Zapisz i wróć').click();
		await button(page, 'Zatwierdź nową wersję').click();
		await expect(page).toHaveURL(/step=summary/);
		await expect(page.getByRole('list', { name: 'Zatwierdzone wersje' }).getByRole('listitem')).toHaveCount(2);
		expect(quotes.quotes[0].currentRevision).toBe(2n);
	});

	test('archiwum: wycena bez edycji i przywrócenie', async ({ page }) => {
		await open(page, '/wyceny/q1', new FakeQuotes([quote('q1', { number: 'W/014/2026', currentRevision: 1n })]));
		await button(page, 'Archiwizuj').click();
		await expect(page.getByText('Przeniesiono do archiwum')).toBeVisible();
		await expect(button(page, 'Edytuj')).toHaveCount(0);
		await button(page, 'Przywróć').click();
		await expect(page.getByText('Przywrócono wycenę')).toBeVisible();
		await expect(button(page, 'Edytuj')).toBeVisible();
	});

	test('stara wycena jest tylko do odczytu, a jej skrypt nie działa', async ({ page }) => {
		const old = quote('q1', { number: 'W/002/2026', currentRevision: 2n }, { title: 'Dawna', documentSchemaVersion: 0 });
		const quotes = await open(page, '/wyceny/q1', new FakeQuotes([old]));
		await expect(page.getByText('Można ją przeczytać i pobrać, ale nie zmienić.')).toBeVisible();
		const frame = page.frameLocator('iframe[title="Dokument wyceny"]');
		await expect(frame.getByText('Stara wycena, wersja 2')).toBeVisible();
		await button(page, 'Pokaż: Wersja 1').click();
		await expect(frame.getByText('Stara wycena, wersja 1')).toBeVisible();
		await expect(button(page, 'Edytuj')).toHaveCount(0);
		await expect(button(page, 'Pobierz numerowany PDF')).toBeEnabled();
		await expect(page).toHaveTitle(/^Dawna/);
		expect(quotes.calls).not.toContain('SaveQuoteWorkflow');
	});
});
