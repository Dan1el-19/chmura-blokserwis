# Etap 3: praca na plikach — plan wykonania

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** W nowym interfejsie da się zrobić wszystko, co codziennie robi się na plikach: znaleźć, obejrzeć, pobrać, przesłać, nazwać, przenieść i wyrzucić.

**Architecture:** Zmiana pokazuje się od razu jako nakładka na wczytane listy (`PendingChanges`), a nie jako przepisana pamięć podręczna. Błąd zdejmuje nakładkę, więc jedna nieudana zmiana nie cofa innych. Przeniesienie, kosz i „Cofnij” zawsze idą przez zbiorcze metody API, także dla jednego pliku. Przesyłanie używa istniejących `UploadManager` i `src/lib/multipart`, a jego stan żyje w ramie aplikacji, ponad widokami.

**Tech Stack:** jak w etapie 2, bez nowych pakietów.

**Spec:** [2026-12-22-nowy-interfejs-design.md](../specs/2026-12-22-nowy-interfejs-design.md), makiety `F-Desk` i `F-Phone` opisane w [mapie](2026-12-22-nowy-interfejs-mapa.md). Wzór zachowań: `git show 4a8cb99:src/lib/components/StoragePage.svelte` i testy z `4a8cb99:e2e`.

## Global Constraints

- Kod zaczyna się po akceptacji tego planu przez właściciela. Połączenie wymaga wcześniej wdrożonego PR z `parent_id` w `UniSourceCFL`.
- Obowiązują ograniczenia z etapu 2: kolory tylko w `app.css`, cele dotykowe co najmniej 44 px, obsługa od 320 px, animacje tylko przy `no-preference`, polskie teksty, każdy `.svelte` przez `svelte-autofixer`.
- Numer wersji wpisu (`expected_revision`) idzie z każdą zmianą. Zbiorcza metoda przyjmuje najwyżej 100 wpisów.
- Komunikaty błędów daje `storageErrorMessage`. Do użytkownika nie trafia kod błędu.
- Bez nieczynnych przycisków. `Udostępnij` i kolumna `Link` dochodzą razem z oknem linku w etapie 4.
- Pobieranie folderu nie istnieje w API. Folder nie ma działania `Pobierz`.
- W repozytorium, PR i zrzutach żadnych prawdziwych nazw plików.

## Decyzje, których nie ma w makietach

| Sprawa | Decyzja |
|---|---|
| `Zmień nazwę` i `Szczegóły` | w menu „⋯” paska zaznaczenia, gdy zaznaczony jest jeden element, i w menu „⋯” podglądu |
| `Zaznacz wszystko` | w tym samym menu, na komputerze także Ctrl+A; obejmuje wczytane pliki |
| Sortowanie po dacie dodania i typ pliku | menu sortowania; na komputerze ten sam przycisk co na telefonie, po prawej stronie nagłówka |
| Plik bez podglądu (np. DWG) | okno z dużą ikoną i `Pobierz` |
| Szczegóły przesyłania | kliknięcie karty `Przesyłanie` otwiera okno z listą; na telefonie karta leży nad dolną krawędzią |
| Wybór sortowania | pamiętany w przeglądarce, osobno dla osoby i przestrzeni; na start data zmiany, najnowsze na górze |

## Review Focus

1. Dwie zmiany naraz, pierwsza się nie udaje: druga zostaje na ekranie, a plik z pierwszej wraca. (zadanie 3)
2. Odpowiedź sprzed zmiany dochodzi po niej: usunięty plik nie pojawia się na chwilę z powrotem. (zadanie 3)
3. Wylogowanie albo zmiana konta w trakcie przesyłania: nic nie wysyła się dalej, a druga osoba nie widzi nazw plików pierwszej. (zadanie 7)
4. Upuszczenie folderu na samego siebie albo do własnego podfolderu: nic się nie dzieje, bez zapytania do API. (zadanie 5)
5. Wstecz przy otwartym podglądzie na telefonie: zamyka podgląd, zostaje w folderze i w tym samym miejscu listy. (zadanie 6)
6. Szybkie pisanie w szukaniu przy wolnej sieci: na ekranie jest wynik ostatniego tekstu. (zadanie 2)
7. Skrót `P`, `/` albo Ctrl+A podczas pisania w polu lub przy otwartym oknie: nie uruchamia działania na plikach. (zadanie 4)

## Pliki

| Plik | Odpowiada za |
|---|---|
| `src/lib/app/data/{keys,catalog}.ts` | dodatkowo szukanie i filtr typu |
| `src/lib/app/data/changes.svelte.ts` | nakładka zmian, zmiana nazwy, przeniesienie, kosz, „Cofnij”, nowy folder |
| `src/lib/app/data/transfers.svelte.ts` | limity i `UploadManager` dla zalogowanej osoby |
| `src/lib/app/data/download.ts` | pobranie jednego i wielu plików |
| `src/lib/app/files/sort.svelte.ts` | wybór sortowania i filtra |
| `src/lib/app/files/groups.ts` | podział listy na `Foldery`, `Ostatnie 7 dni`, `Wcześniej` |
| `src/lib/app/files/selection.svelte.ts` | zaznaczenie |
| `src/lib/app/files/drag.svelte.ts` | co jest przeciągane i gdzie można to upuścić |
| `src/lib/app/files/{SearchField,SortMenu,AddMenu,SelectionBar}.svelte` | części ekranu |
| `src/lib/app/files/{NameDialog,MoveDialog,DetailsDialog,PreviewDialog,TextPreview}.svelte` | okna |
| `src/lib/app/shell/{TransferCard,TransferDialog}.svelte` | postęp przesyłania |
| `src/lib/app/ui/{toast.svelte.ts,Toast.svelte}` | krótkie komunikaty |
| usuwane: `src/lib/cloud-state.svelte.ts` z testem | zastępują go zapytania i `transfers.svelte.ts`; testy kolejki przechodzą do `src/lib/upload-manager.svelte.test.ts` |

---

### Task 1: Nowy kontrakt API

**Files:** `proto/unisourcecfl/catalog/v1/catalog.proto`, `src/lib/gen/**` (tylko przez generator)

- [ ] **Step 1:** Skopiuj `catalog.proto` z wdrożonego commita `UniSourceCFL`. Skrót commita wpisz w treść commita. Jeśli backend nie jest jeszcze wdrożony, użyj commita z jego PR i powtórz to zadanie po wdrożeniu, przed połączeniem.
- [ ] **Step 2: Uruchom** `pnpm proto:generate && pnpm proto:check && pnpm proto:check:backend <ścieżka> && pnpm check` → Expected: PASS, w `git diff` tylko `parent_id` i `parent_names`.
- [ ] **Step 3: Commit** `Update the catalog contract`

### Task 2: Szukanie, sortowanie, podział listy

**Files:**
- Create: `files/{sort.svelte.ts,groups.ts,SearchField.svelte,SortMenu.svelte}`
- Modify: `data/{keys,catalog}.ts`, `files/{FilesPage,FileList,FileRow}.svelte`, `shell/{Shell,PhoneHeader}.svelte`, `paths.ts`, `e2e/support/app.ts`
- Test: `files/{sort.svelte,groups}.test.ts`, `data/catalog.test.ts`, `files/FilesPage.svelte.test.ts`, `e2e/files.spec.ts`

**Interfaces:**
- Produces:

```ts
// catalog.ts
export type FileType = 'ALL' | 'IMAGE' | 'PDF' | 'AUDIO' | 'VIDEO' | 'TEXT' | 'OTHER';
export type EntriesQuery = { spaceId: string; folderId: string; sortBy: SortBy; direction: 'ASC' | 'DESC'; fileType?: FileType };
export type SearchHit = { entry: Entry; path: Entry[] };
export function searchOptions(account: Account, query: EntriesQuery & { text: string }): /* infiniteQueryOptions, select → SearchHit[] */;
// keys.ts: `search(account, query)`; `entries` i `search` zaczynają się od `lists(account)`
// sort.svelte.ts
export type Sort = { by: SortBy; direction: 'ASC' | 'DESC'; fileType: FileType };
export class SortChoice { constructor(userId: string, spaceId: string); readonly value: Sort; choose(by: SortBy): void; filter(type: FileType): void }
// groups.ts
export function groupEntries(entries: Entry[], sortBy: SortBy, now: Date): { title: string; entries: Entry[] }[];
```

- [ ] **Step 1: Testy**

```ts
it('dzieli pliki według daty tylko przy sortowaniu po dacie zmiany', () => {
	const list = [folder('Umowy'), file('a', '2026-12-16'), file('b', '2026-12-15')];
	const now = new Date('2026-12-22T12:00:00+01:00');
	const titles = (by: SortBy) => groupEntries(list, by, now).map((g) => [g.title, g.entries.length]);
	expect(titles('MODIFIED_AT')).toEqual([['Foldery', 1], ['Ostatnie 7 dni', 1], ['Wcześniej', 1]]);
	expect(titles('NAME')).toEqual([['Foldery', 1], ['Pliki', 2]]);
});
it('drugie kliknięcie tej samej kolumny odwraca kierunek', () => {
	const sort = new SortChoice('u1', 'main');
	expect(sort.value).toEqual({ by: 'MODIFIED_AT', direction: 'DESC', fileType: 'ALL' });
	sort.choose('NAME'); expect(sort.value.direction).toBe('ASC');
	sort.choose('NAME'); expect(sort.value.direction).toBe('DESC');
	expect(new SortChoice('u1', 'main').value.by).toBe('NAME');
	expect(new SortChoice('u2', 'main').value.by).toBe('MODIFIED_AT');
});
```

„Ostatnie 7 dni” to dziś i sześć poprzednich dni kalendarzowych. Zepsuta wartość w `localStorage` daje wybór początkowy.

`searchOptions`: `parentId` tylko z `folderId`; ten sam tekst w innym folderze to inny klucz.
E2E: na górze pole `Szukaj w plikach wspólnych`, w `/personal` `Szukaj w plikach prywatnych`, w folderze `Szukaj w tym folderze`; wynik pokazuje folder, w którym leży; otwarcie wyniku-folderu i Wstecz wracają do wyników; brak wyników → `Nie ma tu takiego pliku. Wpisz krótszy fragment nazwy.`; odpowiedź na `pro` opóźniona względem `projekt` nie zmienia wyniku; 120 plików doczytuje się przy przewijaniu; po otwarciu folderu z dołu listy i Wstecz `scrollY` różni się o najwyżej 5 px.

- [ ] **Step 2: Uruchom** `pnpm test src/lib/app && pnpm test:e2e --project=chromium --project=mobile files` → Expected: FAIL.
- [ ] **Step 3: Zaimplementuj.**
  - Tekst szukania jest w adresie jako `szukaj`, wpisywany po 250 ms bez pisania przez `goto(…, { replace: true, reset: false })`. Zmiana folderu go usuwa. `viewHref` zostaje bez zmian.
  - Komputer: pasek 72 px z polem najwyżej 460 px (40 px wysokości, podpowiedź `/`). Telefon: lupa w nagłówku zamienia go w pole 44 px z `Zamknij szukanie`.
  - Nagłówki `Nazwa`, `Rozmiar`, `Zmieniono` to przyciski z `aria-sort` na kolumnie i strzałką przy aktywnej. Menu: `Data zmiany`, `Data dodania`, `Nazwa`, `Rozmiar`, kreska, `Wszystkie pliki`, `Obrazy`, `PDF`, `Dźwięk`, `Wideo`, `Tekst`, `Inne`. Przycisk ma nazwę wyboru, np. `Data`, a przy filtrze także typ. Przy `Data dodania` ostatnia kolumna nazywa się `Dodano` i pokazuje `created_at`.
  - Następna strona wczytuje się, gdy przycisk `Pokaż więcej` zbliża się do ekranu na 600 px. Przycisk zostaje dla klawiatury i po błędzie.
  - `gcTime` list to 30 minut, żeby Wstecz miał z czego odtworzyć miejsce.
- [ ] **Step 4: Uruchom te same polecenia** → Expected: PASS.
- [ ] **Step 5: Commit** `Add search and sorting to the file list`

### Task 3: Zmiany widoczne od razu

**Files:**
- Create: `data/changes.svelte.ts`, `ui/{toast.svelte.ts,Toast.svelte}`
- Modify: `shell/Shell.svelte`, `files/FilesPage.svelte`, `shell/Sidebar.svelte`
- Test: `data/changes.svelte.test.ts`, `ui/Toast.svelte.test.ts`

**Interfaces:**
- Produces:

```ts
export type Target = { spaceId: string; folderId: string; label: string };
export class Changes {
	constructor(client: QueryClient, account: Account, toast: Toasts);
	/** Wczytane wpisy z nałożonymi zmianami w toku. */
	apply(entries: Entry[]): Entry[];
	rename(entry: Entry, name: string): Promise<void>;
	move(entries: Entry[], target: Target): Promise<void>;
	trash(entries: Entry[]): Promise<void>;
	createFolder(spaceId: string, folderId: string, name: string, requestId: string): Promise<Entry>;
}
export const [getChanges, setChanges] = createContext<Changes>();
export class Toasts { current: { text: string; undo?: () => void } | null; show(text: string, undo?: () => void): void; dismiss(): void }
```

- [ ] **Step 1: Testy** (API jako atrapa)

```ts
it('nieudana zmiana cofa tylko siebie', async () => {
	const [a, b] = [file('a'), file('b')];
	const first = deferred(), second = deferred();
	trash.bulkTrashEntries.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
	void changes.trash([a]); void changes.trash([b]);
	expect(names(changes.apply([a, b]))).toEqual([]);
	first.resolve({ results: [{ entryId: 'a', success: false, error: 'REVISION_CONFLICT' }] });
	await vi.waitFor(() => expect(names(changes.apply([a, b]))).toEqual(['a']));
	expect(toast.current?.text).toBe('Ten element zmienił się w międzyczasie. Widok został odświeżony; ponów akcję.');
});
it('„Cofnij” przywraca z numerem wersji po wyrzuceniu', async () => {
	await changes.trash([file('a', { revision: 4 })]);
	expect(toast.current?.text).toBe('W koszu: 1');
	toast.current?.undo?.();
	expect(trash.bulkRestoreEntries.mock.lastCall?.[0].items).toMatchObject([{ entryId: 'a', expectedRevision: 5 }]);
});
```

Ponadto: 101 wpisów to dwa zapytania; zerwane połączenie powtarza paczkę raz z tym samym `requestId`; częściowy błąd → `Przeniesiono 2 z 3. Element o tej nazwie już istnieje.` i wraca tylko nieudany; odpowiedź listy rozpoczęta przed zmianą nie przywraca wpisu; przeniesienie między przestrzeniami podaje `targetSpaceId`; zmiana nazwy na tę samą nic nie wysyła; zmiana odświeża listy, ścieżkę i foldery w panelu.

- [ ] **Step 2: Uruchom** `pnpm test src/lib/app` → Expected: FAIL.
- [ ] **Step 3: Zaimplementuj.** Nakładka to `SvelteMap` z identyfikatora na `{ name }` albo `hidden`. Po sukcesie, w tej kolejności: `cancelQueries` na listach, zapis wyniku w pamięci podręcznej (`setQueriesData`), zdjęcie nakładki, `invalidateQueries`. Po błędzie: zdjęcie nakładki, komunikat, a przy `REVISION_CONFLICT` i `NOT_FOUND` także odświeżenie list. Kody z `BulkEntryResult.error` zamieniaj na `ConnectError` i przepuszczaj przez `storageErrorMessage`, żeby tekst był jeden. Komunikat z „Cofnij” znika dopiero po zamknięciu albo następnym komunikacie, zwykły po 3,5 s. Miejsce: na dole, 26 px na komputerze i 96 px na telefonie, a przy otwartym oknie na górze. `role="status"`.
- [ ] **Step 4: Uruchom to samo** → Expected: PASS.
- [ ] **Step 5: Commit** `Show file changes before the server answers`

### Task 4: Zaznaczanie i pasek działań

**Files:**
- Create: `files/{selection.svelte.ts,SelectionBar.svelte,NameDialog.svelte,DetailsDialog.svelte}`, `data/download.ts`
- Modify: `files/{FilesPage,FileList,FileRow}.svelte`, `ui/Menu.svelte` (strona otwierania `top`)
- Test: `files/{selection.svelte,SelectionBar.svelte}.test.ts`, `data/download.test.ts`, `e2e/files.spec.ts`

**Interfaces:**
- Produces:

```ts
export class Selection {
	constructor(visible: () => Entry[]);
	readonly entries: Entry[]; readonly count: number;
	has(id: string): boolean;
	toggle(id: string, range?: boolean): void;   // range = Shift
	all(): void; clear(): void;
}
export function countLabel(n: number): string;   // 1 zaznaczony, 2 zaznaczone, 5 zaznaczonych, 22 zaznaczone
export function download(entries: Entry[]): Promise<{ started: number; failed: Entry[]; folders: number }>;
```

- [ ] **Step 1: Testy.** `Selection`: Shift zaznacza zakres w widocznej kolejności, także w górę; wpis, który zniknął z listy, znika z zaznaczenia; zmiana folderu, przestrzeni i szukania czyści. `countLabel` dla 1, 2, 5, 12, 22. `download`: najwyżej 4 zapytania naraz; foldery pominięte i policzone.
  E2E, komputer: ikona zamienia się w pole wyboru po najechaniu i fokusie; `P` pobiera, Escape czyści, Ctrl+A zaznacza wczytane, a w polu szukania i przy otwartym oknie żaden skrót nie działa na pliki. Telefon: dotknięcie ikony albo przytrzymanie 500 ms zaznacza, przewijanie palcem nie zaznacza, a przy trwającym zaznaczaniu dotknięcie wiersza przełącza go zamiast otwierać. Pasek mieści się przy 320 px i nie zasłania ostatniego wiersza.
- [ ] **Step 2: Uruchom** `pnpm test src/lib/app && pnpm test:e2e --project=chromium --project=mobile files` → Expected: FAIL.
- [ ] **Step 3: Zaimplementuj według makiet.** Zaznaczony wiersz: `selection`, promień 12 px. Pasek: szkło, `role="toolbar"`, `Zaznaczone pliki`, kolejno wyczyść, liczba, `Pobierz` (gdy jest choć jeden plik), „⋯”. Menu: `Zmień nazwę` i `Szczegóły` przy jednym elemencie, `Zaznacz wszystko`, `Do kosza`. `Przenieś` dochodzi w zadaniu 5. Okno nazwy zaznacza tekst bez rozszerzenia, a pusta nazwa blokuje `Zapisz`; zamyka się od razu, a gdy serwer odrzuci nazwę, komunikat ma powód. Szczegóły: nazwa, folder, rozmiar, dodano, zmieniono, miejsce przechowywania (`R2` albo `RustFS`, tylko pliki). Komunikat pobierania: `Pobieranie: 3`, z folderami `Pobieranie: 3. Folderów nie da się pobrać.`
- [ ] **Step 4: Uruchom te same polecenia** → Expected: PASS.
- [ ] **Step 5: Commit** `Add selection and bulk actions`

### Task 5: Przenoszenie i nowy folder

**Files:**
- Create: `files/{MoveDialog,AddMenu}.svelte`, `files/drag.svelte.ts`
- Modify: `files/{FilesPage,FileRow,SelectionBar}.svelte`, `shell/{Sidebar,NavLinks}.svelte`
- Test: `files/{MoveDialog.svelte,drag.svelte}.test.ts`, `e2e/files.spec.ts`

**Interfaces:**
- Consumes: `Changes.move`, `Changes.createFolder`, `entriesOptions`, `pathOptions`, `NameDialog`.
- Produces:

```ts
export class Drag {
	entries: Entry[];                                   // pusto, gdy nic nie jest przeciągane
	canDrop(target: Target, path: Entry[]): boolean;    // path: foldery nad celem razem z nim
	/** Atrybuty celu: ondragenter, ondragover, ondragleave, ondrop. */
	target(target: Target, path: Entry[]): HTMLAttributes<HTMLElement>;
}
```

- [ ] **Step 1: Testy.** `canDrop` jest `false` dla folderu, w którym wszystko już leży, dla samego siebie i dla własnego podfolderu; `true` dla drugiej przestrzeni.
  `MoveDialog`: otwiera się w bieżącym folderze; przełącznik `Pliki wspólne` / `Pliki prywatne`; przenoszone foldery nie są na liście; `Przenieś tutaj` nieaktywne w folderze źródłowym; długa lista folderów doczytuje się.
  E2E, komputer: przeciągnięcie pliku na folder w liście, na część ścieżki, na folder w panelu i na `Pliki prywatne`; przeciągnięcie jednego z trzech zaznaczonych przenosi trzy. Telefon: to samo oknem. Nowy folder pojawia się na liście, a zajęta nazwa zostawia okno otwarte z komunikatem i wpisanym tekstem.
- [ ] **Step 2: Uruchom te same polecenia co w zadaniu 4** → Expected: FAIL.
- [ ] **Step 3: Zaimplementuj.** `Dodaj` na komputerze po prawej stronie paska, na telefonie przycisk 60 px z promieniem 22 px, ukryty przy zaznaczeniu. Do zadania 7 menu ma tylko `Nowy folder`. `createFolder` dostaje przy ponowieniu ten sam `requestId`, dopóki nazwa się nie zmieni. Cel pod przeciąganym plikiem ma tło `selection`. Komunikat: `Przeniesiono do: Umowy`.
- [ ] **Step 4: Uruchom te same polecenia** → Expected: PASS.
- [ ] **Step 5: Commit** `Move files and create folders`

### Task 6: Podgląd

**Files:**
- Create: `files/{PreviewDialog,TextPreview}.svelte`, typ `App.PageState` w `src/app.d.ts`
- Modify: `files/{FilesPage,FileRow}.svelte`
- Test: `files/PreviewDialog.svelte.test.ts`, `e2e/preview.spec.ts`

**Interfaces:**
- Consumes: `mediaKindForFilename`, `capturePlayback`, `restorePlayback`, `readTextPreview`, `catalog.getPreview`, `Changes`, `download`.
- Produces: `PreviewDialog: { files: Entry[]; id: string; onmove: (id: string) => void; onclose: () => void }`; stan w `page.state.podglad: string`.

- [ ] **Step 1: Testy.** Zdjęcie, PDF, dźwięk, wideo i tekst pokazują właściwy element; `.dwg` pokazuje ikonę i `Pobierz` bez zapytania `GetPreview`; tekst powyżej 1 MiB → `Podgląd skrócono. Pobierz plik, aby zobaczyć całość.`; adres wygasający za 10 s odnawia się, a film gra dalej od tego samego miejsca; błąd → komunikat, `Spróbuj ponownie`, `Pobierz`; szybkie przejście przez trzy pliki pokazuje trzeci, a dwa pierwsze nie grają w tle; wyrzucenie pliku z podglądu zamyka okno.
  E2E: strzałki i przyciski zmieniają plik, foldery są pomijane; Wstecz zamyka podgląd i zostawia folder oraz `scrollY`; po zamknięciu fokus wraca na wiersz; na telefonie okno wysuwa się od dołu.
- [ ] **Step 2: Uruchom** `pnpm test src/lib/app && pnpm test:e2e --project=chromium --project=mobile preview` → Expected: FAIL.
- [ ] **Step 3: Zaimplementuj według makiet.** Otwarcie: `goto(page.url, { shallow: true, state: { podglad: id } })`, zamknięcie: `history.back()`, przejście do sąsiedniego pliku z `replace: true`. Zasłona `veil` z rozmyciem 9 px, okno do 860 px z promieniem 26 px. Menu „⋯”: `Zmień nazwę`, `Przenieś`, `Szczegóły`, `Do kosza`. PDF w `iframe` z `sandbox="allow-scripts allow-same-origin"` i `referrerpolicy="no-referrer"`, jak dotychczas. Rodzaj podglądu ostatecznie wskazuje `media_kind` z odpowiedzi.
- [ ] **Step 4: Uruchom te same polecenia** → Expected: PASS. Podgląd PDF i wideo sprawdź też w Firefoksie w CI.
- [ ] **Step 5: Commit** `Add file preview`

### Task 7: Przesyłanie

**Files:**
- Create: `data/transfers.svelte.ts`, `shell/{TransferCard,TransferDialog}.svelte`, `src/lib/upload-manager.svelte.test.ts`
- Modify: `src/lib/upload-manager.svelte.ts` (sprawdzenie nazw przed wysłaniem), `shell/{Shell,Sidebar}.svelte`, `files/{AddMenu,FilesPage}.svelte`
- Delete: `src/lib/cloud-state.svelte.ts`, `src/lib/cloud-state.svelte.test.ts`
- Test: `data/transfers.svelte.test.ts`, `shell/TransferDialog.svelte.test.ts`, `e2e/upload.spec.ts`

**Interfaces:**
- Produces:

```ts
export class Transfers {
	constructor(client: QueryClient, account: Account, options?: { multipart?: Partial<MultipartControllerOptions> });
	readonly manager: UploadManager;
	readonly progress: number;        // 0–100, ważone rozmiarem plików w toku
	readonly unsafeToClose: boolean;  // coś się wysyła lub czeka w kolejce
	add(files: File[], target: Target): Promise<void>;
	dispose(): void;                  // UploadManager.reset()
}
// UploadManager
addChecked(files: File[], target: UploadDestination, maxBytes: number): Promise<void>;
```

- [ ] **Step 1: Przenieś testy kolejki** z `cloud-state.svelte.test.ts` do `upload-manager.svelte.test.ts`: kolejka w tle z zapamiętanym celem, anulowanie w kolejce, błąd jednego pliku nie zatrzymuje reszty, sukces mimo nieudanego odświeżenia, znikanie po 5 s. **Uruchom** `pnpm test upload-manager` → Expected: PASS przed zmianą kodu.
- [ ] **Step 2: Nowe testy.** `addChecked` czyta listę folderu raz na całą partię, a pliki z zajętą nazwą dostają od razu stan `conflict`, bez liczenia sumy; dwa pliki o tej samej nazwie w jednej partii też. `dispose` w trakcie wysyłania: brak dalszych zapytań. Limity: `getUploadLimits` z wartością ponad `MAX_UPLOAD_BYTES` → błąd, nie wysyłanie; za duży plik → komunikat z limitem, a pozostałe idą.
  E2E: wybór i upuszczenie plików na stronę; upuszczenie na folder w liście wysyła do niego; konflikt → `Zachowaj oba`, `Zastąp`, `Pomiń`, a przy folderze o tej nazwie bez `Zastąp`; przejście do innego folderu nie przerywa; wstrzymanie, wznowienie i anulowanie dużego pliku; po przeładowaniu strony duży plik czeka z `Wybierz ten sam plik`, a inny plik → komunikat; zamykanie karty ostrzega tylko w trakcie wysyłania; po wylogowaniu nie ma śladu nazw.
- [ ] **Step 3: Uruchom** `pnpm test && pnpm test:e2e --project=chromium --project=mobile upload` → Expected: FAIL.
- [ ] **Step 4: Zaimplementuj.** `Transfers` powstaje w `Shell`, więc `{#key session.account}` tworzy go od nowa dla każdej osoby. `Dodaj` dostaje `Prześlij pliki`. Karta według makiety: `Przesyłanie`, procent, pasek 5 px; gdy coś czeka na decyzję, tekst `Potrzebna decyzja`. Okno konfliktu otwiera się samo, po jednym pliku. Tryb przesyłania z ustawień czyta się z obecnego klucza `unisource-cloud:<userId>:upload-mode`, bo ekran ustawień wróci w etapie 4. Upuszczony katalog → `Przeciągnij pliki, nie folder.` Po zakończeniu partii: `Przesłano: 3`.
- [ ] **Step 5: Usuń `cloud-state.svelte.ts` z testem. Uruchom** `pnpm check && pnpm test && pnpm test:e2e --project=chromium --project=mobile upload` → Expected: PASS.
- [ ] **Step 6: Commit** `Add uploads to the new interface`

### Task 8: Sprawdzenie całości i pull request

- [ ] **Step 1: Porównaj zachowania** z testami `4a8cb99:e2e/{bulk-move,bulk-trash,catalog-selection,catalog-sort,cross-space,document-preview,move-entry,multipart,preview,search,upload-conflict}.spec.ts`. Zachowanie bez odpowiednika dopisz albo wypisz w PR z powodem.
- [ ] **Step 2: Zrzuty** 390 i 1440 px, oba motywy: lista, zaznaczenie, szukanie, menu, przenoszenie, podgląd, przesyłanie. Porównaj z `F-Desk` i `F-Phone`, napraw różnice i pokaż właścicielowi.
- [ ] **Step 3: Dokumentacja.** README, `docs/frontend-state.md`, `docs/ui-guidelines.md`: co działa i co wraca w etapach 4–6. W mapie odhacz część „Pliki”.
- [ ] **Step 4: Uruchom** `pnpm check && pnpm lint && pnpm test && pnpm test:e2e && pnpm proto:check && pnpm build` → Expected: PASS.
- [ ] **Step 5: Commit** `Describe file work in the new interface`, pull request. Na górze opisu: wymaga wdrożonego backendu.
- [ ] **Step 6: Po połączeniu** właściciel przechodzi na produkcji typowy dzień pracy na komputerze i telefonie: szukanie, podgląd, przesłanie małego i dużego pliku, przeniesienie, kosz i „Cofnij”.
