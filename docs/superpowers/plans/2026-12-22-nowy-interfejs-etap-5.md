# Etap 5: strona klienta — plan wykonania

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Klient otwiera link `/s/<adres>`, także wysłany przed przebudową, podaje hasło, jeśli trzeba, ogląda plik lub folder i pobiera pliki.

**Architecture:** Strona nie ładuje Clerk ani pamięci zapytań aplikacji. Dane czytają remote functions na serwerze, więc klient od razu dostaje gotową stronę. Otwarty podfolder i plik są w adresie, dzięki czemu działa `Wstecz`. Podgląd to ten sam komponent co w aplikacji, tylko z innym źródłem adresu pliku. Pobieranie zostaje przy obecnym `/s/<adres>/download`.

**Tech Stack:** SvelteKit remote functions, Svelte 5, `pdfjs-dist` (już w projekcie). Bez nowych pakietów i bez zmian w backendzie.

**Spec:** [2026-12-22-nowy-interfejs-design.md](../specs/2026-12-22-nowy-interfejs-design.md), makiety `R10-{File,Folder,Pass,Gone}` i `R10-P{File,Folder,Pass,Gone}`. Wzór zachowań: `4a8cb99:src/routes/s/[address]/+page.svelte`, `4a8cb99:src/lib/components/PublicFolder.svelte`.

## Global Constraints

- Kod zaczyna się po akceptacji tego planu przez właściciela.
- Obowiązują ograniczenia z etapów 2–4: kolory tylko w `app.css`, pismo w `rem`, cele dotykowe co najmniej 44 px, obsługa od 320 px, animacje tylko przy `no-preference`, polskie teksty, każdy `.svelte` przez `svelte-autofixer`.
- Strona wysyła `Cache-Control: no-store, private`, `X-Robots-Tag: noindex, nofollow, noarchive`, `Referrer-Policy: no-referrer`. Remote functions same dają `private, no-store`.
- Hasło idzie tylko w treści żądania. Nie trafia do adresu, dzienników ani z powrotem do strony (`_password`).
- Liczników wyświetleń i pobrań klient nie widzi i nie dostaje.
- W repozytorium, PR i zrzutach żadnych prawdziwych nazw plików ani adresów linków.

## Decyzje, których nie ma w makietach albo które je zmieniają

| Sprawa | Decyzja |
|---|---|
| PDF | rysuje go `pdfjs-dist`, strona pod stroną. Ramka przeglądarki na iPhonie nie przewija dokumentu. To samo dostaje podgląd w aplikacji |
| Powiększenie | dotknięcie strony PDF lub zdjęcia otwiera je na całym ekranie, jak w makiecie |
| PDF powyżej 20 MB, pliki bez podglądu | ikona i `Pobierz` |
| Wyczerpany limit pobrań | zamiast `Pobierz` zdanie `Limit pobrań został wyczerpany.`; podglądu też nie ma, bo backend go wtedy nie daje |
| Zbyt wiele prób hasła | `Za dużo prób. Spróbuj ponownie za minutę.` |
| Awaria lub brak sieci | `Nie udało się otworzyć linku.` i `Spróbuj ponownie`, nie `Ten link już nie działa` |
| Nazwa pliku chronionego hasłem | niewidoczna przed podaniem hasła, także w kodzie strony i tytule karty. Backend ją podaje, więc usuwa ją nasz serwer |
| Kolejność w folderze | najpierw foldery, potem pliki, po nazwie; backend zwraca kolejność dodania |
| Pusty folder | `Ten folder jest pusty.` |
| Adresy | `/s/<adres>?folder=<id>`, `/s/<adres>?plik=<id>` |
| Logo | nie jest linkiem; klient nie ma po co trafiać na logowanie |

## Co wynika z backendu i SvelteKit

- `info` dla folderu zwraca `kind: "FOLDER"`, dla pliku nie zwraca `kind`. Wyłączony, wygasły, usunięty i nieznany link daje jednakowe `404`.
- Dostęp po haśle trwa godzinę. Potem `401` znów pokazuje pole hasła, a klient zostaje w tym samym folderze.
- Adres podglądu żyje 5 minut. Film i nagranie odnawiają go tak jak w aplikacji.
- Folder przychodzi po 50 pozycji. Serwer łączy do 20 stron (1000 pozycji), dopiero potem sortuje. Resztę daje `Pokaż więcej`.
- W `query` nie wolno ustawiać ani usuwać ciasteczek, więc dostęp zapisuje tylko formularz hasła.
- Ciasteczko musi objąć adresy remote functions, dlatego dostaje ścieżkę `/`. Dostaje też nową nazwę `share_access_<adres>`: starsze ciasteczko o węższej ścieżce przesłoniłoby nowe.
- Serwer strony pobiera dane sam, więc testy w przeglądarce nie mogą ich podstawić. Testy E2E dostają mały udawany backend uruchamiany razem z aplikacją.

## Review Focus

1. Odświeżenie i `Wstecz` na telefonie w podfolderze i przy otwartym pliku: klient wraca o jeden krok, nie wychodzi ze strony. (zadanie 4)
2. Dostęp wygasa przy otwartej stronie: pole hasła, a nie `Ten link już nie działa`. (zadanie 2)
3. Dwukrotne naciśnięcie `Pobierz`: zużywa jedno pobranie z limitu; świadome pobranie po chwili działa. (zadanie 3)
4. Odświeżenie danych i odnowienie podglądu: nie liczą się jako nowe wyświetlenie. (zadanie 1)
5. Podgląd nie wczytuje się: `Pobierz` nadal działa. (zadanie 3)
6. Identyfikator pliku spoza udostępnionego folderu wpisany w adres: `Ten link już nie działa`, bez nazwy pliku. (zadanie 4)

## Pliki

| Plik | Odpowiada za |
|---|---|
| `src/lib/server/share-api.ts` | zapytania do backendu i zamiana odpowiedzi na stany strony |
| `src/lib/server/share-proxy.ts` | nazwa ciasteczka, nagłówki |
| `src/routes/s/[address]/share.remote.ts` | `getShare`, `getFolder`, `unlock`, `visit` |
| `src/routes/s/[address]/{+page.server.ts,+page.svelte}` | nagłówki, wybór ekranu |
| `src/lib/app/client/{ClientFrame,PasswordForm,ClientFile,ClientFolder,Gone}.svelte` | ekrany klienta |
| `src/lib/app/files/{PreviewContent,PdfPreview,Zoom}.svelte` | podgląd wspólny dla aplikacji i klienta |
| `e2e/support/share-api.ts`, `e2e/client.spec.ts` | udawany backend i testy |

Usuwamy trasy `info`, `unlock`, `folder`, `visit` razem z testami, bo zastępują je remote functions. Trasa `download` zostaje.

---

### Task 1: Dane linku

**Files:** Create: `src/lib/server/share-api.ts`, `share.remote.ts`, `+page.server.ts`. Modify: `share-proxy.ts`, `download/+server.ts`. Delete: `info`, `unlock`, `folder`, `visit`.

**Interfaces — Produces:**
```ts
type Preview = { url: string; expiresAt: string; contentId: string };
type SharedFile = { name: string; sizeBytes: number; preview: Preview | null; limitReached: boolean };
type Share =
	| { state: 'gone' } | { state: 'locked' } | { state: 'unavailable' }
	| ({ state: 'file' } & SharedFile)
	| { state: 'folder'; name: string; limitReached: boolean };
type Item = { id: string; name: string; kind: 'FILE' | 'FOLDER'; sizeBytes: number | null };
getShare: query<{ address: string; file?: string }, Share>;
getFolder: query<{ address: string; folder?: string; after?: string },
	{ state: 'open'; items: Item[]; path: { id: string; name: string }[]; next: string } | { state: 'gone' | 'locked' | 'unavailable' }>;
unlock: form<{ address: string; _password: string }>; // wynik: 'ok' | 'wrong' | 'wait' | 'failed'
visit: command<{ address: string; viewId: string }>;
```

- [ ] **Step 1: Napisz testy** `share-api.test.ts`: `404` → `gone`, `401` → `locked`, `503` i błąd sieci → `unavailable`; link z hasłem nie zwraca nazwy; w wyniku nie ma liczników; folder z wyczerpanym limitem ma `limitReached: true`; 120 pozycji w trzech stronach wraca jako jedna lista, foldery pierwsze, `Zdjęcie 2` przed `Zdjęcie 10`; błędne argumenty kończą się błędem `400` bez pytania backendu.
- [ ] **Step 2: Napisz testy** `unlock`: dobre hasło ustawia `share_access_<adres>` (`httpOnly`, `secure`, `sameSite: lax`, `path: /`, czas z odpowiedzi); złe daje `wrong`, `429` daje `wait`; hasła nie ma w wyniku. `download` czyta nowe ciasteczko i dalej przekazuje `requestId`.
- [ ] **Step 3:** Uruchom → Expected: FAIL. Zbuduj. Argumenty sprawdza własna funkcja przy `'unchecked'`. `visit` wywołuje przeglądarka raz na otwarcie strony, więc roboty komunikatorów nie podbijają licznika.
- [ ] **Step 4: Uruchom** testy → Expected: PASS. **Commit** `Read shared links on the server`

### Task 2: Rama, hasło, link nieaktywny

**Files:** Create: `ClientFrame.svelte`, `PasswordForm.svelte`, `Gone.svelte`, `+page.svelte`, `e2e/support/share-api.ts`, `e2e/client.spec.ts`. Modify: `playwright.config.ts`.

- [ ] **Step 1: Napisz testy E2E:** nieaktywny link pokazuje `Ten link już nie działa`; hasło: `Otwórz` wyłączone przy pustym polu, złe daje `Hasło jest nieprawidłowe.` i czyści pole, dobre otwiera plik; `429` daje komunikat o próbach; wygaśnięcie dostępu wraca do hasła i po podaniu otwiera ten sam podfolder; awaria daje `Spróbuj ponownie`; strona nie pobiera Clerk; odpowiedź ma trzy nagłówki z Global Constraints; źródło strony z hasłem nie zawiera nazwy pliku.
- [ ] **Step 2:** Zbuduj. Na komputerze lewa kolumna ma 380 px, na telefonie logo jest nad zaokrągloną kartą.
- [ ] **Step 3: Uruchom** testy → Expected: PASS. Porównaj z `R10-Pass`, `R10-PPass`, `R10-Gone`, `R10-PGone`.
- [ ] **Step 4: Commit** `Open shared links with a password`

### Task 3: Plik

**Files:** Create: `ClientFile.svelte`, `PdfPreview.svelte`, `Zoom.svelte`. Modify: `PreviewContent.svelte`, `PreviewDialog.svelte`.

**Interfaces — Produces:** `PreviewContent` przyjmuje `{ name: string; load: (signal: AbortSignal) => Promise<Preview | null> }`; aplikacja podaje `catalog.getPreview`, strona klienta `getShare`.

- [ ] **Step 1: Napisz testy:** PDF pokazuje wszystkie strony i mieści się w 320 px; strony poza ekranem nie są rysowane; uszkodzony lub zbyt duży PDF daje ikonę i `Tego pliku nie da się tu obejrzeć.`; powiększenie otwiera się dotknięciem i klawiaturą, zamyka `Escape` i oddaje fokus; dotychczasowe testy podglądu przechodzą.
- [ ] **Step 2: Napisz testy E2E:** `Pobierz` wysyła `GET /s/<adres>/download`; dwa szybkie naciśnięcia mają ten sam `requestId`, a naciśnięcie po 5 sekundach nowy; wyczerpany limit zastępuje przycisk zdaniem; na telefonie `Pobierz` jest zawsze widoczny na dole i nie zasłania końca dokumentu.
- [ ] **Step 3:** Zbuduj, uruchom testy → Expected: PASS. Porównaj z `R10-File` i `R10-PFile`.
- [ ] **Step 4: Commit** `Show a shared file`

### Task 4: Folder

**Files:** Create: `ClientFolder.svelte`.

- [ ] **Step 1: Napisz testy E2E:** podfolder i plik otwierają się, przycisk z nazwą folderu wyżej i `Wstecz` cofają o jeden krok; `Escape` robi to samo; odświeżenie zostaje w miejscu; pobranie z wiersza wysyła `file=<id>`; przycisk ma nazwę `Pobierz: <plik>`; folder z ponad 1000 pozycji daje `Pokaż więcej`; późna odpowiedź poprzedniego pliku nie zastępuje nowego; obcy identyfikator daje `Ten link już nie działa`; długa nazwa nie wychodzi poza 320 px.
- [ ] **Step 2:** Zbuduj, uruchom testy → Expected: PASS. Porównaj z `R10-Folder` i `R10-PFolder`.
- [ ] **Step 3: Commit** `Browse a shared folder`

### Task 5: Sprawdzenie całości i pull request

- [ ] **Step 1:** Porównaj zachowania z testami `4a8cb99:e2e/{public-share,public-folder}.spec.ts`. Czego nie ma, wypisz w PR z powodem.
- [ ] **Step 2: Zrzuty** 390 i 1440 px, oba motywy: plik, folder, plik z folderu, hasło, złe hasło, link nieaktywny, wyczerpany limit. Porównaj z makietami i pokaż właścicielowi.
- [ ] **Step 3: Dokumentacja:** README, `docs/frontend-state.md`, `docs/ui-guidelines.md`, mapa.
- [ ] **Step 4: Uruchom** `pnpm check && pnpm lint && pnpm test && pnpm test:e2e && pnpm proto:check && pnpm build` → Expected: PASS.
- [ ] **Step 5: Commit** `Describe the client page`, pull request.
- [ ] **Step 6:** Po wdrożeniu właściciel otwiera link wysłany przed przebudową oraz nowy z hasłem, na telefonie.
