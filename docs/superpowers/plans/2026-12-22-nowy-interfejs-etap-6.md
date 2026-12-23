# Etap 6: wyceny — plan wykonania

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Wyceny wracają do Chmury w nowym wyglądzie: lista, pięć kroków od arkusza do zatwierdzonego PDF, edycja, rewizje i archiwum. Działanie zostaje takie, jakie było.

**Architecture:** Dziś logika i wygląd siedzą razem w `QuoteEditor.svelte` (1032 wiersze). Logika przechodzi bez zmiany zachowania do klasy `QuoteDraftSession`, a nowe ekrany w `src/lib/app/quotes` tylko ją pokazują. Klasa żyje, dopóki wycena jest otwarta, więc zmiana kroku nie gubi zmian ani pracy asystenta. Krok i tryb edycji zostają w adresie (`?step=`, `?edit=1`), więc stare zakładki działają. PDF rysują komponenty z etapu 5.

**Tech Stack:** to, co jest w projekcie. Bez nowych pakietów i bez zmian w backendzie (`UniSourceGO`).

**Spec:** [2026-12-22-nowy-interfejs-design.md](../specs/2026-12-22-nowy-interfejs-design.md), makiety `R8-List`, `R8-Quote`, `R8-PList`, `R8-PQuote` (źródła zawierają wszystkie kroki, także te bez zrzutów). Wzór zachowań: `src/lib/quotes`, `4a8cb99:src/routes/wyceny`.

## Global Constraints

- Kod zaczyna się po akceptacji tego planu przez właściciela.
- Nie zmieniamy działania wycen, wyglądu PDF ani backendu. Brak w API zgłaszamy, zamiast go obchodzić.
- Obowiązują ograniczenia z etapów 2–5: kolory tylko w `app.css`, pismo w `rem`, cele dotykowe co najmniej 44 px, obsługa od 320 px, animacje tylko przy `no-preference`, polskie teksty, każdy `.svelte` przez `svelte-autofixer`.
- Kwoty liczymy na liczbach całkowitych (`ui.ts`), nigdy na ułamkach zmiennoprzecinkowych. Zła lub pusta wartość daje `—`.
- Płatna praca asystenta rusza tylko po naciśnięciu przycisku. Odświeżenie strony, `Wstecz` i ponowienie po błędzie sieci jej nie powtarzają.
- W repozytorium, PR i zrzutach żadnych prawdziwych klientów, adresów ani cen firmy.

## Decyzje, których nie ma w makietach albo które je zmieniają

| Sprawa | Decyzja |
|---|---|
| Wyceny w starym formacie (sprzed kreatora) | tylko do odczytu: dokument, PDF, historia rewizji, archiwum. Bez edycji i zatwierdzania. **Do potwierdzenia przez właściciela** |
| Długa lista | doczytuje się przy przewijaniu, jak pliki, zamiast `Poprzednia` i `Następna` |
| Brak wybranej organizacji | zamiast listy zdanie i przycisk `Wybierz <nazwa>` dla każdej organizacji osoby |
| Błąd zapisu | przy stanie zapisu `Nie zapisano` i `Ponów zapis`; dane zostają w polach |
| Zmiana w innym oknie | pasek z `Wczytaj nowszą wersję`; wpisane dane zostają obok do skopiowania |
| Ostrzeżenia z arkusza, np. różna suma | nad pozycjami w kroku `Sprawdź dane` |
| Arkusz nierozpoznany | w kroku `Import danych` pola `Wskaż kolumny` i `Przelicz` |
| Opis pozycji | w edycji pole pod nazwą, otwierane przyciskiem `Dodaj opis`; niepuste widać od razu |
| Kolejność części opisu | przy każdej części `W górę`, `W dół`, `Usuń`; w makiecie ich nie ma, a dziś działają |
| Asystent | tylko w kroku 4. Dziś jest też obok edycji; makieta go tam nie ma, a krok 4 można otworzyć w każdej chwili |
| Szczegóły pracy asystenta | zwinięte: wyszukiwania, źródła, rozmowa, porównanie z obecnym tekstem, zmienione nazwy pozycji, PDF propozycji |
| Historia rewizji i ponowienie PDF | na ekranie gotowej wyceny pod kwotą, gdy rewizji jest więcej niż jedna albo PDF się nie udał |
| Wycena z archiwum | otwiera się do odczytu, zamiast `Edytuj` jest `Przywróć` |
| Zatwierdzenie | jak dziś bez dodatkowego pytania; przycisk działa dopiero, gdy na ekranie jest PDF aktualnej wersji |
| Usuwamy | `Standard opisu` i `Generuj PDF szkicu`: są tylko w starym edytorze i dla nowych wycen nie da się ich dziś otworzyć |

## Co wynika z backendu

- `ListQuotes` zwraca po 20 (najwyżej 50) wycen z całym szkicem, od ostatnio zmienianej. Nie podaje liczby wszystkich, więc koniec listy to strona krótsza niż 20.
- Kwoty na liście liczy strona z pozycji. Wycena z cenami netto pokazuje `netto`, bo backend nie podaje brutto.
- Każdy zapis podaje wersję szkicu. `Aborted` oznacza, że ktoś zmienił ją wcześniej.
- Każda zmiana ma `idempotencyKey`. Ponowienie tej samej próby używa tego samego klucza, zmiana danych nowego.
- `PermissionDenied` oznacza inną organizację niż Blokserwis. Po `clerk.setActive({ organization })` sesja jest ta sama, więc `AppRoot` nie przebudowuje strony i nic nie ginie.
- Zapisany etap (`workflow`) nie zna kroku `details`; zapisujemy go jako `review`, tak jak dziś.
- Arkusz ma najwyżej 5 MB, PDF do podglądu 20 MB.
- API przyjmuje tylko adres `chmura.blokserwis.pl`, więc prawdziwe działanie sprawdza dopiero właściciel po wdrożeniu.

## Review Focus

1. Szybkie pisanie i od razu `Zapisz i wróć` albo zmiana kroku: ostatni znak jest zapisany. (zadanie 1)
2. Utrata sieci tuż po uruchomieniu asystenta: druga próba nie uruchamia płatnej pracy drugi raz. (zadanie 1)
3. Zmiana danych, gdy na ekranie jest stary PDF: nie da się zatwierdzić ani pobrać nieaktualnego dokumentu. (zadanie 5)
4. `Wstecz` w telefonie w edycji i w powiększeniu PDF: cofa o jeden krok i nie gubi zmian. (zadanie 4, 5)
5. Propozycja asystenta gotowa po tym, jak ktoś zmienił szkic: nie da się jej zastosować, strona mówi dlaczego. (zadanie 5)
6. Przecinek w cenie, puste pole, ilość 0: kwota `—`, a nie zero ani zła suma. (zadanie 4)

## Pliki

| Plik | Odpowiada za |
|---|---|
| `src/lib/quotes/draft-session.svelte.ts` | szkic, zapis, konflikt, import, etap, zatwierdzenie, rewizje |
| `src/lib/quotes/assistant.svelte.ts` | praca asystenta, rozmowa, propozycja |
| `src/lib/quotes/document.svelte.ts` | PDF szkicu, propozycji i rewizji |
| `src/lib/quotes/{ui,wizard-state,ai-progress,pdf-preview,preview}.ts` | zostają; z `ui.ts` znikają klasy CSS |
| `src/lib/app/data/quotes.ts` | zapytanie listy |
| `src/lib/app/quotes/QuotesPage.svelte`, `QuoteRow.svelte`, `OrganizationChoice.svelte` | lista |
| `src/lib/app/quotes/QuotePage.svelte`, `Steps.svelte`, `QuoteBar.svelte` | rama wyceny, kroki, przyciski na górze i dole |
| `src/lib/app/quotes/{Import,Review,Details,Assistant,Document,Edit}Step.svelte` | kroki |
| `src/lib/app/quotes/{LineFields,ScopeFields,Proposal,Activity,Chat,Markdown,OldQuote}.svelte` | części kroków |
| `src/routes/(app)/wyceny/+page.svelte`, `src/routes/(app)/wyceny/[id]/+page.svelte` | trasy; znikają przekierowania z etapu 2 |

Usuwamy wszystkie `src/lib/quotes/*.svelte`. Ich testy przechodzą na nowe klasy i ekrany.

---

### Task 1: Logika bez wyglądu

**Files:** Create: trzy pliki `*.svelte.ts` z tabeli i ich testy. Modify: `ui.ts`.

**Interfaces — Produces:**
```ts
class QuoteDraftSession {
	constructor(id: string, go: (stage: WizardStage, editing?: boolean) => Promise<void>);
	readonly quote: Quote | undefined; draft: QuoteDraft | undefined;
	readonly saveState: 'clean' | 'dirty' | 'saving' | 'error'; readonly conflict: boolean;
	readonly recovered: string; readonly busy: boolean; readonly error: string;
	readonly lines: QuoteLine[]; readonly imported: QuoteImportResult | undefined;
	readonly revisions: QuoteRevisionInfo[]; readonly old: boolean;
	readonly assistant: QuoteAssistant; readonly document: QuoteDocument;
	start(): Promise<void>; dispose(): void;
	changed(): void; save(): Promise<boolean>; loadNewer(): Promise<void>;
	upload(file: File): Promise<void>; remap(): Promise<void>; applyImport(): Promise<boolean>;
	moveTo(stage: WizardStage, editing?: boolean): Promise<boolean>;
	continueWith(ai: boolean): Promise<void>; approve(): Promise<void>;
	setArchived(archived: boolean): Promise<void>;
}
class QuoteAssistant { operation; messages; readonly proposal; readonly stale: boolean;
	start(): Promise<void>; send(text: string): Promise<boolean>; stop(): Promise<void>; apply(): Promise<void> }
class QuoteDocument { readonly bytes: Uint8Array | undefined; readonly current: boolean; readonly error: string;
	show(revision?: bigint): Promise<void>; shown(bytes: Uint8Array): void; retry(): Promise<void>;
	download(revision?: bigint): Promise<void> }
```

- [ ] **Step 1: Przenieś testy** z `QuoteEditor.svelte.test.ts` i `QuoteWizard.svelte.test.ts` na klasy, po jednym na każde zachowanie: konflikt zachowuje dane, ponowny zapis, zmiana w trakcie zapisu, ponowienie tym samym kluczem, brak zapłaty za asystenta, gdy zapis etapu się nie udał, powrót do zapisanego etapu, PDF tylko aktualnej wersji, wygasły adres PDF bez nowego generowania. Test starego edytora bez odpowiednika wypisz w PR z powodem.
- [ ] **Step 2: Dodaj testy** z Review Focus 1 i 2.
- [ ] **Step 3:** Uruchom → Expected: FAIL. Przenieś kod, nie pisz go od nowa. Uruchom → Expected: PASS.
- [ ] **Step 4: Commit** `Separate quote logic from its screens`

### Task 2: Lista i wejście

**Files:** Create: `data/quotes.ts`, `QuotesPage.svelte`, `QuoteRow.svelte`, `OrganizationChoice.svelte`, trasa listy, `e2e/support/quotes.ts` (udawane API wycen w pamięci), `e2e/quotes.spec.ts`. Modify: `NavLinks.svelte`, `paths.ts`, `keys.ts`, `auth/session.svelte.ts`, `playwright.config.ts` (`PUBLIC_QUOTES_API_URL`).

**Interfaces — Produces:** `QUOTES = '/wyceny'`, `quoteHref(id: string)`, `quotesOptions(account, archived: boolean)`, `AppSession.organizations: { id: string; name: string }[]`, `AppSession.selectOrganization(id: string): Promise<void>`.

- [ ] **Step 1: Napisz testy E2E:** `Wyceny` w menu między plikami prywatnymi a koszem; wiersz ma nazwę, klienta, `Szkic` lub numer, datę i kwotę; `Archiwum` jest w adresie (`?archiwum=1`), więc działa `Wstecz`; 45 wycen doczytuje się przy przewijaniu; pusta lista `Nie ma tu wycen.`; brak organizacji pokazuje wybór, a po nim listę; awaria daje `Spróbuj ponownie`; bez `PUBLIC_QUOTES_API_URL` pozycji w menu nie ma; upuszczenie pliku na wyceny niczego nie przesyła.
- [ ] **Step 2:** Zbuduj, uruchom → Expected: PASS. Porównaj z `R8-List` i `R8-PList`.
- [ ] **Step 3: Commit** `List quotes in the new interface`

### Task 3: Rama wyceny, import i sprawdzenie

**Files:** Create: `QuotePage.svelte`, `Steps.svelte`, `QuoteBar.svelte`, `ImportStep.svelte`, `ReviewStep.svelte`, trasa wyceny.

- [ ] **Step 1: Napisz testy E2E:** `/wyceny/nowa` nie tworzy szkicu, dopóki nie wybierzesz pliku albo `Wprowadź dane ręcznie`; plik większy niż 5 MB i inny niż XLSX daje zdanie bez wysyłania; po imporcie otwiera się `Sprawdź dane`; ostrzeżenie o sumie; nierozpoznany arkusz pokazuje `Wskaż kolumny`; kroki jeszcze niedostępne są nieaktywne; na telefonie pasek pięciu kresek z nazwą kroku w nagłówku; przyciski na dole nie zasłaniają końca treści ani paska przesyłania.
- [ ] **Step 2:** Zbuduj, uruchom → Expected: PASS. Porównaj z krokami `import` i `review` w `R8-Quote` i `R8-PQuote`.
- [ ] **Step 3: Commit** `Import and check a quote`

### Task 4: Dane i edycja

**Files:** Create: `DetailsStep.svelte`, `EditStep.svelte`, `LineFields.svelte`, `ScopeFields.svelte`.

- [ ] **Step 1: Napisz testy:** brak nazwy, klienta lub daty zaznacza pola i nie przechodzi dalej; dodanie i usunięcie pozycji zachowuje numery wierszy arkusza; `12,50` × `2` daje `25,00 zł`; ilość `0` i pusta cena dają `—`; kolejność części opisu; stan zapisu `Zapisywanie…`, `Zapisano`, `Nie zapisano`; konflikt pokazuje pasek i kopię danych; wyjście z niezapisanymi zmianami pyta; `Wstecz` z edycji wraca do kroku.
- [ ] **Step 2:** Zbuduj, uruchom → Expected: PASS. Sprawdź 320 px. Porównaj z `details` i edycją w makietach.
- [ ] **Step 3: Commit** `Edit a quote`

### Task 5: Asystent, dokument i zatwierdzenie

**Files:** Create: `AssistantStep.svelte`, `Proposal.svelte`, `Activity.svelte`, `Chat.svelte`, `Markdown.svelte`, `DocumentStep.svelte`, `OldQuote.svelte`. Modify: `files/PdfPreview.svelte` (przyjmuje też gotowe bajty). Delete: `src/lib/quotes/*.svelte`.

- [ ] **Step 1: Napisz testy E2E** na podstawie `4a8cb99:e2e/wizard-agent.spec.ts` i `quotes-v2-layout.spec.ts`: propozycja, poprawka w rozmowie, zastosowanie, pominięcie, `Zatrzymaj`; nieaktualna propozycja; HTML w odpowiedzi asystenta jest zwykłym tekstem; `Zatwierdź wycenę` działa dopiero przy aktualnym PDF; zatwierdzenie daje numer i `Pobierz numerowany PDF`; edycja zatwierdzonej daje `Zatwierdź nową rewizję`; historia rewizji; nieudany PDF ma `Ponów PDF`; archiwizacja i przywrócenie; stara wycena jest do odczytu.
- [ ] **Step 2:** Zbuduj, uruchom → Expected: PASS. Porównaj z `agent`, `preview`, `summary` i powiększeniem w makietach.
- [ ] **Step 3: Commit** `Finish quotes in the new interface`

### Task 6: Sprawdzenie całości i pull request

- [ ] **Step 1:** Przywróć `playwright.quotes-integrated.config.ts`, `e2e/{quotes-flow.ts,quotes-integrated.spec.ts,quotes-live.spec.ts}` z nowymi nazwami przycisków, bo uruchamia je test w `UniSourceGO`. Testy wycen z udawanym API idą w `pnpm test:e2e`, dodatkowo w WebKit (iPhone 13) w CI.
- [ ] **Step 2:** Porównaj zachowania ze wszystkimi testami `4a8cb99:e2e/{quotes-*,wizard-agent}`. Czego nie ma, wypisz w PR z powodem.
- [ ] **Step 3: Zrzuty** 390 i 1440 px, oba motywy: lista, pięć kroków, edycja, gotowa wycena, powiększenie, konflikt. Porównaj z makietami i pokaż właścicielowi.
- [ ] **Step 4:** Usuń z `src/lib` to, czego nic już nie używa po starym interfejsie. Dokumentacja: README, `docs/frontend-state.md`, `docs/ui-guidelines.md`, `docs/wyceny/e2e-acceptance.md`, mapa.
- [ ] **Step 5: Uruchom** `pnpm check && pnpm lint && pnpm test && pnpm test:e2e && pnpm proto:check && pnpm build` → Expected: PASS.
- [ ] **Step 6: Commit** `Describe quotes`, pull request.
- [ ] **Step 7:** Po wdrożeniu właściciel przechodzi jedną wycenę od arkusza do zatwierdzonego PDF.
