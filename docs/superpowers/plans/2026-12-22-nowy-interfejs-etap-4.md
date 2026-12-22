# Etap 4: linki, kosz, ustawienia — plan wykonania

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Z nowego interfejsu da się wysłać komuś link do pliku lub folderu, odzyskać albo na zawsze usunąć pliki z kosza i zmienić ustawienia zapisu.

**Architecture:** Linki całej przestrzeni wczytuje jedno zapytanie (`ListSpaceShares`, wszystkie strony), a lista plików łączy je z wpisami po `entry_id`. Okno linku jest jedno i otwiera się z paska zaznaczenia, podglądu i kolumny `Link`. Kosz używa tej samej kolejki zmian co pliki (`Changes`), a ustawienia zwykłego zapytania z numerem wersji.

**Tech Stack:** jak w etapie 3, bez nowych pakietów i bez zmian w backendzie.

**Spec:** [2026-12-22-nowy-interfejs-design.md](../specs/2026-12-22-nowy-interfejs-design.md), makiety `R9-DeskShare`, `R9-PhoneShare`, `R10-Trash`, `R10-PTrash`, `R9-Set`, `R9-PSet`. Wzór zachowań: `4a8cb99:src/lib/components/{ShareLinksDialog,StoragePage,StorageSettingsPage}.svelte` i `4a8cb99:src/routes/shares/+page.svelte`.

## Global Constraints

- Kod zaczyna się po akceptacji tego planu przez właściciela.
- Obowiązują ograniczenia z etapów 2 i 3: kolory tylko w `app.css`, pismo w `rem`, cele dotykowe co najmniej 44 px, obsługa od 320 px, animacje tylko przy `no-preference`, polskie teksty, każdy `.svelte` przez `svelte-autofixer`.
- Numer wersji (`expected_revision`) idzie z każdą zmianą linku, wpisu i ustawień.
- Hasło linku nie trafia do adresu, dzienników, pamięci przeglądarki ani pamięci zapytań.
- W repozytorium, PR i zrzutach żadnych prawdziwych nazw plików ani adresów linków.
- Strona `/s/...` wraca w etapie 5. Do tego czasu nowy link można utworzyć i skopiować, ale klient go nie otworzy. Mówi o tym opis PR i wiadomość do właściciela.

## Decyzje, których nie ma w makietach albo które je zmieniają

| Sprawa | Decyzja |
|---|---|
| Adres nowego linku | z nazwy pliku i 8 losowych znaków, np. `oferta-na-domofony-k7f3q9x2`. Makieta ma samą nazwę, ale taki adres dałoby się odgadnąć i otworzyć cudzy plik. Własny adres nadal można wpisać |
| Etykieta linku | nie wraca: służyła do odróżniania kilku linków, a plik ma teraz jeden |
| `Unieważnij` | nie wraca: `Usuń link` też odbiera dostęp na stałe, a `Wyłącz link` na chwilę |
| Przesunięcie palcem, które otwierało udostępnianie | nie wraca: `Udostępnij` jest w pasku zaznaczenia |
| `Udostępnij` przy kilku zaznaczonych | niewidoczne; każdy link ma osobne ustawienia |
| `Usuń hasło` | przycisk pod polem hasła, tylko gdy link je ma |
| Termin | sam dzień; link działa do końca tego dnia |
| Folder, z którego pochodzi element kosza | przy nazwie na komputerze, pod nazwą na telefonie, tak jak w wynikach szukania |
| Adresy | `/trash`, `/trash?pliki=prywatne`, `/settings` |
| Osoba bez uprawnień administratora | widzi wybór miejsca i zdanie `Największy plik: … MB`, bez pól z limitami |

## Co wynika z backendu

- `UpdateShare` odrzuca link unieważniony oraz wygasły, którego adres został już zwolniony. Kontrakt nie mówi, czy adres jest zwolniony. Po `Aborted` okno wczytuje link jeszcze raz: gdy numer wersji się zmienił, pokazuje nowe wartości, a gdy nie, mówi `Tego linku nie da się już zmienić.` i daje `Utwórz nowy link`.
- `BulkRestoreEntries` nie przywraca elementu, którego folder też jest w koszu lub zniknął. `RestoreEntry` przywraca go na najwyższy poziom. Elementy odrzucone zbiorczo ponawiamy więc pojedynczo.
- `DeletePermanently` tylko przyjmuje zlecenie. Element znika z listy od razu po odpowiedzi.

## Review Focus

1. Przerwane połączenie przy tworzeniu linku i ponowna próba: powstaje jeden link, nie dwa. (zadanie 2)
2. Adres zajęty przez cudzy link: okno zostaje otwarte z wpisanymi wartościami. (zadanie 3)
3. Zapis samego limitu pobrań: hasło i termin z godziną ustawioną w starej wersji zostają bez zmian. (zadanie 3)
4. Przeglądarka nie pozwala na schowek: link powstaje, a okno pokazuje `Kopiuj` zamiast fałszywego `Skopiowano`. (zadanie 2)
5. Przywracanie kilku plików, z których jeden ma zajętą nazwę, a folder drugiego zniknął: reszta wraca, o nazwę pada pytanie, drugi ląduje na najwyższym poziomie, a komunikat to mówi. (zadanie 5)
6. Dwie osoby zmieniają limity: druga widzi aktualne wartości i nie nadpisuje ich niechcący. (zadanie 6)
7. Skrót `U` podczas pisania w polu albo przy otwartym oknie: nic nie robi. (zadanie 2)

## Pliki

| Plik (w `src/lib/app`) | Odpowiada za |
|---|---|
| `data/shares.ts` | linki przestrzeni, wybór linku dla wpisu, stan linku |
| `data/share-actions.svelte.ts` | tworzenie, zmiana, wyłączenie, usunięcie |
| `share/address.ts` | adres z nazwy pliku, sprawdzenie własnego adresu, pełny adres strony i pobierania |
| `share/{ShareDialog,ShareOptions,ShareCell}.svelte` | okno, jego opcje, kolumna `Link` |
| `data/trash.ts`, `data/changes.svelte.ts` | lista kosza; przywracanie i trwałe usuwanie |
| `trash/{TrashPage,TrashList,TrashBar,RestoreConflictDialog,DeleteDialog}.svelte` | ekran kosza |
| `data/settings.ts`, `settings/{SettingsPage,LimitsForm}.svelte` | ustawienia |
| `data/upload-mode.svelte.ts` | wybrane miejsce zapisu, dotąd czytane w `transfers.svelte.ts` |
| `ui/Segments.svelte` | przełącznik z makiet; używają go też okno przenoszenia, kosz i ustawienia |
| `shell/{NavLinks,PhoneHeader,Sidebar}.svelte`, `paths.ts` | `Kosz` i `Ustawienia` w nawigacji |
| `src/routes/(app)/{trash,settings}/+page.svelte` | trasy |

---

### Task 1: Trasy i nawigacja

**Files:** Create: `ui/Segments.svelte`, trasy. Modify: `paths.ts`, `shell/*`, `files/MoveDialog.svelte`.

**Interfaces — Produces:** `trashHref(view: View): string`, `Segments` z `{ label, options: { value, label }[], value, onchange }`.

- [ ] **Step 1: Napisz testy:** `Kosz` i `Ustawienia` są w panelu i w menu telefonu i oznaczają bieżącą stronę; `Pliki wspólne` nie są wtedy oznaczone; na telefonie tytuł w pasku to nazwa strony, a lupa jest tylko przy plikach; `/trash?pliki=prywatne` otwiera kosz plików prywatnych.
- [ ] **Step 2:** Zbuduj. Pozycji `Wyceny` nie dodawaj, wraca w etapie 6. Przenieś przełącznik z `MoveDialog` do `Segments`.
- [ ] **Step 3: Uruchom** testy ramy i `e2e/{app,phone,move}.spec.ts` → Expected: PASS.
- [ ] **Step 4: Commit** `Add trash and settings to the navigation`

### Task 2: Link: tworzenie, kopiowanie, kolumna

**Files:** Create: `data/{shares.ts,share-actions.svelte.ts}`, `share/*`. Modify: `files/{FilesPage,FileList,FileRow,SelectionBar,PreviewDialog}.svelte`, `data/keys.ts`, `e2e/support/app.ts`.

**Interfaces — Produces:**
- `sharesOptions(account, spaceId)`: `Map<string, ShareLink[]>` po `entry_id`, najnowszy pierwszy, bez unieważnionych; wczytuje kolejne strony po 100
- `linkState(link: ShareLink, now: Date): 'active' | 'paused' | 'expired' | 'limit'`
- `addressFrom(name: string, random: string): string`, najwyżej 64 znaki, tylko `a-z0-9-`
- `ShareActions.create(entry, options)`, `.update(link, changes)`, `.remove(links)`

- [ ] **Step 1: Napisz testy jednostkowe:** `Żółta łódź.pdf` daje `zolta-lodz-…`; nazwa z samych znaków specjalnych daje poprawny adres; bardzo długa nazwa mieści się w 64 znakach razem z losową częścią; druga próba po zerwanym połączeniu ma to samo `request_id`; zmiana danych między próbami daje nowe `request_id`; stany linku na granicy terminu i limitu.
- [ ] **Step 2: Napisz test e2e:** bez linku okno ma `Utwórz i skopiuj link`; po kliknięciu schowek zawiera pełny adres, a w kolumnie `Link` pojawia się `bez pobrań`; zablokowany schowek zostawia widoczny adres i `Kopiuj`; folder nie ma `Kopiuj adres pobierania`; `U` działa z listy, a w polu szukania nie.
- [ ] **Step 3:** Zbuduj okno. Adres kopiuj przez `ClipboardItem` z obietnicą, bo Safari odrzuca schowek po oczekiwaniu na serwer. Na telefonie przy wierszu jest tylko ikona linku. Kolumna `Link` nie wstrzymuje listy: gdy linki się nie wczytają, pliki działają dalej.
- [ ] **Step 4: Uruchom** testy → Expected: PASS. Porównaj z `R9-DeskShare` i `R9-PhoneShare`.
- [ ] **Step 5: Commit** `Add sharing to the new interface`

### Task 3: Link: opcje, wyłączenie, usunięcie

**Files:** Modify: `share/{ShareDialog,ShareOptions}.svelte`, `data/share-actions.svelte.ts`.

- [ ] **Step 1: Napisz testy:** `Zapisz` jest widoczny dopiero po zmianie i wysyła tylko zmienione pola; `Usuń hasło` wysyła puste hasło; limit `0`, ujemny i ułamkowy daje komunikat przy polu; termin w przeszłości też; własny adres poza zasadą 3–64 znaków tak samo; zmiana adresu ostrzega `Stary adres przestanie działać.`; zajęty adres zostawia wpisane wartości; `Aborted` działa jak w „Co wynika z backendu”.
- [ ] **Step 2: Napisz test e2e:** wyłączony link ma w oknie i kolumnie `Wyłączony` oraz `Włącz link`; `Usuń link` pyta `Usunąć link? Osoby, które go mają, stracą dostęp.`; `Usuń starsze linki` jest w menu tylko przy więcej niż jednym linku i zostawia najnowszy.
- [ ] **Step 3:** Zbuduj, uruchom testy → Expected: PASS.
- [ ] **Step 4: Commit** `Add link options`

### Task 4: Kosz: lista i trwałe usuwanie

**Files:** Create: `data/trash.ts`, `trash/{TrashPage,TrashList,TrashBar,DeleteDialog}.svelte`. Modify: `data/{keys.ts,changes.svelte.ts}`, `files/selection.svelte.ts`, `e2e/support/app.ts`.

**Interfaces — Produces:** `trashOptions(account, spaceId)`, `daysLeft(purgeAt: Date, now: Date): number` (w górę, najmniej 1), `Changes.deleteForever(entries: Entry[])`.

- [ ] **Step 1: Napisz testy:** `1 dzień`, `2 dni`, `29 dni`; poniżej 4 dni tekst jest wyróżniony; pusty kosz mówi `Kosz jest pusty.`, a błąd wczytania tego nie mówi; długi kosz doczytuje się sam; przełączenie przestrzeni czyści zaznaczenie; nieudane usunięcie zostawia element zaznaczony.
- [ ] **Step 2:** Zbuduj. `Usuń na zawsze` zawsze pyta (`Usunąć na zawsze? … Tego nie da się cofnąć.`) i czeka na serwer, bez natychmiastowego znikania.
- [ ] **Step 3: Uruchom** testy → Expected: PASS. Porównaj z `R10-Trash` i `R10-PTrash`.
- [ ] **Step 4: Commit** `Add the trash`

### Task 5: Kosz: przywracanie

**Files:** Create: `trash/RestoreConflictDialog.svelte`. Modify: `data/changes.svelte.ts`, `trash/TrashPage.svelte`.

**Interfaces — Produces:** `Changes.restore(entries: Entry[]): Promise<Entry[]>` zwraca elementy z zajętą nazwą.

- [ ] **Step 1: Napisz testy:** przywrócony element znika z kosza od razu i jest na liście plików; błąd go zwraca; odrzucone zbiorczo idą pojedynczo przez `RestoreEntry`; element bez folderu daje komunikat `Przywrócono do: Pliki wspólne`; kilka zajętych nazw pyta po kolei; `Zachowaj oba` wybiera pierwszą wolną nazwę, także gdy zajęta jest na dalszej stronie folderu; `Zastąp` jest tylko dla pliku zastępującego plik i wysyła numery wersji obu; element starszy niż 30 dni daje komunikat z `TRASH_EXPIRED`.
- [ ] **Step 2:** Zbuduj, używając `nextAvailableUploadName` z `src/lib/upload-conflict.ts`.
- [ ] **Step 3: Uruchom** testy → Expected: PASS.
- [ ] **Step 4: Commit** `Restore files from the trash`

### Task 6: Ustawienia

**Files:** Create: `data/{settings.ts,upload-mode.svelte.ts}`, `settings/*`. Modify: `data/transfers.svelte.ts`.

- [ ] **Step 1: Napisz testy** według `4a8cb99:src/lib/components/StorageSettingsPage.svelte.test.ts`: zamiana na bajty bez utraty dokładności, przecinek i kropka, limit `0`, górna granica pola, błąd przy właściwym polu, konflikt wersji wczytuje aktualne wartości i nie wysyła ponownie, zwykłe konto nie pyta o ustawienia administratora, ostrzeżenie przy limicie niższym niż zajęte miejsce, niezapisane wartości zostają po przejściu na inną stronę.
- [ ] **Step 2: Napisz test:** wybór miejsca działa od następnego przesłania, trwające zostaje przy swoim; zapis dotyczy konta i używa tego samego klucza co stara wersja.
- [ ] **Step 3:** Zbuduj, uruchom testy → Expected: PASS. Porównaj z `R9-Set` i `R9-PSet`.
- [ ] **Step 4: Commit** `Add settings`

### Task 7: Sprawdzenie całości i pull request

- [ ] **Step 1:** Porównaj zachowania z testami `4a8cb99:e2e/{share-links,share-management,bulk-trash}.spec.ts`. Czego nie ma, wypisz w PR z powodem.
- [ ] **Step 2: Zrzuty** 390 i 1440 px, oba motywy: okno linku (bez linku, z linkiem, z opcjami), lista z kolumną `Link`, kosz, zaznaczenie w koszu, konflikt nazwy, ustawienia. Porównaj z makietami i pokaż właścicielowi.
- [ ] **Step 3: Dokumentacja:** README, `docs/frontend-state.md`, `docs/ui-guidelines.md`, mapa.
- [ ] **Step 4: Uruchom** `pnpm check && pnpm lint && pnpm test && pnpm test:e2e && pnpm proto:check && pnpm build` → Expected: PASS.
- [ ] **Step 5: Commit** `Describe sharing, trash and settings`, pull request.
