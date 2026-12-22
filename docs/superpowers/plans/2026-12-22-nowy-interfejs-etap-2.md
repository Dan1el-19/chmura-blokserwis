# Etap 2: fundament nowego interfejsu — plan wykonania

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Pod `/nowa` działa nowy interfejs z logowaniem, nawigacją i listą plików do odczytu, na prawdziwych danych, obok niezmienionego starego.

**Architecture:** Stare trasy przechodzą do grupy `(stara)` z własnym układem i stylami, a `/nowa` ma osobny układ. Nowy kod mieszka w `src/lib/app`. Sesją Clerk zarządza jedna klasa, danymi TanStack Query z kluczem zawierającym użytkownika i sesję.

**Tech Stack:** wersje z etapu 1, `@tanstack/svelte-query` 6, Bits UI 2, Phosphor, `@fontsource-variable/figtree`.

**Spec:** [2026-12-22-nowy-interfejs-design.md](../specs/2026-12-22-nowy-interfejs-design.md), makiety: https://claude.ai/artifact/TpnaoTTsu4Tzyz7Q8ErbxR (strona `pliki`)

## Global Constraints

- Start po połączeniu etapu 1a, od aktualnego `main`.
- Nowy kod nie importuje niczego z `src/lib/components`. Wolno używać wspólnej logiki z `src/lib` (`api.ts`, `clerk-ui.ts`, `clerk-auth-state.ts`, `passkey-environment.ts`, `storage-error.ts`, `gen`).
- Komponenty nie wpisują kolorów na sztywno. Kolory tylko w `src/lib/app/app.css`.
- Motyw wynika z ustawień systemu. Niebieski tylko dla zaznaczenia i najważniejszego przycisku. Szkło tylko na dolnych paskach.
- Telefon: cele dotykowe co najmniej 44 px, pełna obsługa od 320 px, bez dolnego paska nawigacji.
- Animacje tylko przy `prefers-reduced-motion: no-preference`.
- Teksty po polsku, bez angielskich słów widocznych dla użytkownika.
- Każdy plik `.svelte` przechodzi przez `svelte-autofixer` z Svelte MCP (AGENTS.md).

## Review Focus

1. Zmiana konta w trakcie wczytywania listy: nazwy plików poprzedniej osoby nie pojawiają się ani na chwilę. (zadanie 3)
2. Adres folderu usuniętego, przeniesionego albo z drugiej przestrzeni: komunikat i droga powrotu, nie pusta lista. (zadanie 6)
3. Bardzo długa nazwa pliku bez spacji na ekranie 320 px: strona nie przewija się w bok, rozszerzenie zostaje widoczne. (zadanie 6)
4. Zerwane połączenie przy doczytywaniu drugiej strony: wczytane pliki zostają, a obok jest „Spróbuj ponownie”. (zadanie 6)
5. Przycisk Wstecz przy otwartym menu na telefonie: menu nie zostaje otwarte nad nową stroną. (zadanie 5)

## Pliki

| Plik | Odpowiada za |
|---|---|
| `src/routes/(stara)/…` | cały dotychczasowy interfejs, bez zmian w treści |
| `src/routes/nowa/+layout.svelte` | style, `AppRoot`, tytuł, ikona, `noindex` |
| `src/routes/nowa/+page.svelte`, `personal/+page.svelte` | wybór przestrzeni dla `FilesPage` |
| `src/lib/app/app.css` | tokeny i style bazowe |
| `src/lib/app/session.svelte.ts` | Clerk: stan, konto, wylogowanie |
| `src/lib/app/AppRoot.svelte`, `SignIn.svelte` | co widać przed zalogowaniem i po nim |
| `src/lib/app/data/{client,keys,catalog}.ts` | zapytania do API |
| `src/lib/app/paths.ts` | adresy nowego interfejsu |
| `src/lib/app/ui/{Button,Menu,Dialog,FileIcon}.svelte` | wspólne elementy |
| `src/lib/app/shell/{Shell,Sidebar,PhoneHeader,NavLinks}.svelte` | rama aplikacji |
| `src/lib/app/files/{FilesPage,FileList,FileRow}.svelte`, `format.ts` | lista plików |

---

### Task 1: Dwa niezależne układy

**Files:**
- Move: `src/routes/{+layout.svelte,+page.svelte,layout.css,main,personal,s,settings,shares,trash,wyceny}` → `src/routes/(stara)/`
- Modify: `src/lib/components/LayoutTestShell.svelte`, `src/lib/components/HomeTestShell.svelte` (ścieżka importu)
- Create: `src/routes/nowa/+layout.svelte`, `src/routes/nowa/+page.svelte`
- Test: `e2e/nowa.spec.ts`

- [ ] **Step 1: Test**

```ts
test('nowy interfejs nie zmienia starego ani jego stylów', async ({ page }) => {
	await page.goto('/nowa');
	await expect(page.getByRole('heading', { name: 'Pliki wspólne' })).toBeVisible();
	const fonts = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--font-mono'));
	expect(fonts).not.toContain('JetBrains Mono');
	const legacy = await page.request.get('/main?folder=abc', { maxRedirects: 0 });
	expect([legacy.status(), legacy.headers().location]).toEqual([308, '/?folder=abc']);
});
```

- [ ] **Step 2: Uruchom** `pnpm test:e2e --project=chromium nowa` → Expected: FAIL, 404 pod `/nowa`.
- [ ] **Step 3: Przenieś pliki przez `git mv`, popraw dwa importy, dodaj `/nowa` z samym nagłówkiem `Pliki wspólne`.** Układ `/nowa` nie importuje `layout.css`. Główny `+layout.svelte` znika i nie ma następcy.
- [ ] **Step 4: Uruchom** `pnpm check && pnpm test && pnpm test:e2e` → Expected: PASS, wszystkie stare testy bez zmian w oczekiwaniach.
- [ ] **Step 5: Commit** `Separate the current interface into its own route group`

### Task 2: Tokeny i font

**Files:**
- Create: `src/lib/app/app.css`
- Modify: `src/routes/nowa/+layout.svelte`, `package.json`
- Test: `src/lib/app/tokens.test.ts`

**Interfaces:**
- Produces: klasy Tailwind z nazw poniżej, np. `bg-canvas`, `text-muted`, `bg-file-pdf`; `font-sans` = Figtree.

- [ ] **Step 1: Test** (`tokens.test.ts`, środowisko node)

```ts
it('komponenty nie wpisują kolorów na sztywno', () => {
	const files = globSync('src/lib/app/**/*.svelte');
	const offenders = files.filter((f) => /#[0-9a-f]{3,8}\b|rgba?\(|\b(?:bg|text|border)-(?:gray|zinc|blue|red)-\d/i.test(readFileSync(f, 'utf8')));
	expect(offenders).toEqual([]);
});
it('każdy token ma wartość w obu motywach', () => {
	const css = readFileSync('src/lib/app/app.css', 'utf8');
	const [light, dark] = css.split('prefers-color-scheme: dark').map((part) => new Set([...part.matchAll(/(--c-[a-z-]+):/g)].map((m) => m[1])));
	expect([...dark].sort()).toEqual([...light].sort());
	expect(dark.size).toBe(29);
});
```

- [ ] **Step 2: Uruchom** `pnpm test tokens` → Expected: FAIL, brak `app.css`.
- [ ] **Step 3: Napisz `app.css`**

`@import 'tailwindcss'` i `@import '@fontsource-variable/figtree'` (pakiet 5.3.1). Wartości w `:root` jako `--c-<nazwa>`, ciemne w `@media (prefers-color-scheme: dark)`, mapowanie `@theme inline { --color-<nazwa>: var(--c-<nazwa>) }`. Cień i font też w `@theme`.

| Token | Jasny | Ciemny |
|---|---|---|
| `canvas` | `#ffffff` | `#1e1e1e` |
| `panel` | `#f5f5f4` | `#121212` |
| `ink` | `#1b1a19` | `#f7f6f4` |
| `muted` | `#5f5e5b` | `#b4b3b1` |
| `faint` | `#7d7b78` | `#8f8e8c` |
| `line` | `rgba(27,26,25,.12)` | `rgba(255,255,255,.115)` |
| `hover` | `rgba(27,26,25,.03)` | `rgba(255,255,255,.04)` |
| `fill` | `rgba(27,26,25,.07)` | `rgba(255,255,255,.095)` |
| `accent` | `#184ad6` | `#2f62ee` |
| `on-accent` | `#ffffff` | `#ffffff` |
| `selection` | `rgba(24,74,214,.10)` | `rgba(86,132,255,.20)` |
| `focus` | `#184ad6` | `#a9c5ff` |
| `solid` | `#1b1a19` | `#f7f6f2` |
| `on-solid` | `#ffffff` | `#1b1a19` |
| `danger` | `#b3261e` | `#ffa198` |
| `logo` | `#184ad6` | `#8fb2ff` |
| `pop` | `rgba(253,253,252,.94)` | `rgba(48,47,48,.93)` |
| `glass` | `rgba(238,238,237,.68)` | `rgba(140,140,142,.24)` |
| `edge` | `rgba(20,24,34,.11)` | `rgba(255,255,255,.13)` |
| `veil` | `rgba(226,226,225,.68)` | `rgba(12,12,12,.66)` |
| `shadow` | `rgba(20,24,34,.15)` | `rgba(0,0,0,.42)` |
| `folder` | `#5b93ee` | `#9fc5ff` |
| `file-pdf` | `#c04a37` | `#f2a08f` |
| `file-doc` | `#1f73a8` | `#8cc4ea` |
| `file-dwg` | `#4463d6` | `#aebcff` |
| `file-sheet` | `#26814a` | `#8fcfa2` |
| `file-video` | `#946313` | `#e6be7c` |
| `file-image` | `#7c50b4` | `#c9aeea` |
| `file-text` | `#5f5e5b` | `#b4b3b1` |

Baza: tekst 15 px, interlinia 1.35, `color-scheme: light dark`, `:focus-visible` obrys 2 px `focus` z odstępem 2 px. Cień `0 16px 36px` w kolorze `shadow`.

- [ ] **Step 4: Uruchom** `pnpm test tokens && pnpm build` → Expected: PASS, w wyniku buildu są pliki `figtree-latin-ext-*.woff2`.
- [ ] **Step 5: Commit** `Add design tokens for the new interface`

### Task 3: Sesja i warstwa danych

**Files:**
- Create: `src/lib/app/session.svelte.ts`, `src/lib/app/data/{keys,client,catalog}.ts`
- Modify: `package.json` (`@tanstack/svelte-query` ^6.4.12)
- Test: `src/lib/app/session.svelte.test.ts`, `src/lib/app/data/catalog.test.ts`

**Interfaces:**
- Produces:

```ts
// session.svelte.ts
export type SessionStatus = 'loading' | 'signed-out' | 'pending' | 'signed-in' | 'error';
export type Account = { userId: string; sessionId: string };
export class AppSession {
	status: SessionStatus;             // $state, start: 'loading'
	account: Account | null;           // $state.raw, ustawione tylko dla 'signed-in'
	message: string;                   // $state, treść dla 'pending' i 'error'
	constructor(onAccountChange: () => void);
	start(): Promise<void>;            // wielokrotne wywołanie nic nie zmienia
	signOut(): Promise<void>;
	mountSignIn(host: HTMLDivElement): () => void;
	dispose(): void;
}
export function setAppSession(session: AppSession): void;
export function getAppSession(): AppSession;

// data/client.ts
export function createAppQueryClient(): QueryClient;
// data/keys.ts
export const keys: { all(a: Account): QueryKey; spaces(a: Account): QueryKey;
	entries(a: Account, q: EntriesQuery): QueryKey; path(a: Account, spaceId: string, folderId: string): QueryKey };
// data/catalog.ts
export type SortBy = 'NAME' | 'CREATED_AT' | 'MODIFIED_AT' | 'SIZE';
export type EntriesQuery = { spaceId: string; folderId: string; sortBy: SortBy; direction: 'ASC' | 'DESC' };
export function spacesOptions(a: Account);        // dane: Space[]
export function entriesOptions(a: Account, q: EntriesQuery); // dane po select: Entry[]
export function pathOptions(a: Account, spaceId: string, folderId: string); // dane: Entry[], od góry
```

- [ ] **Step 1: Testy danych** (`#lib/api.js` podmienione przez `vi.mock`, wzór w `src/lib/components/Layout.svelte.test.ts`)

```ts
it('pobiera kolejne strony i usuwa powtórzony plik', async () => {
	listEntries.mockResolvedValueOnce({ entries: [{ id: 'a' }, { id: 'b' }], nextPageToken: 't2' })
		.mockResolvedValueOnce({ entries: [{ id: 'b' }, { id: 'c' }], nextPageToken: '' });
	const observer = new InfiniteQueryObserver(client, entriesOptions(alice, query));
	await observer.refetch(); await observer.fetchNextPage();
	expect(observer.getCurrentResult().data?.map((e) => e.id)).toEqual(['a', 'b', 'c']);
	expect(observer.getCurrentResult().hasNextPage).toBe(false);
	expect(listEntries.mock.calls[1][0]).toMatchObject({ spaceId: 'main', pageSize: 50, pageToken: 't2' });
});
it('klucz rozróżnia konto i sesję', () => {
	expect(keys.entries(alice, query)).not.toEqual(keys.entries({ ...alice, sessionId: 's2' }, query));
});
it('nie ponawia braku uprawnień ani braku elementu, a błąd sieci ponawia dwa razy', () => {
	const retry = createAppQueryClient().getDefaultOptions().queries!.retry as (n: number, e: Error) => boolean;
	expect(retry(0, new ConnectError('', Code.PermissionDenied))).toBe(false);
	expect(retry(0, new ConnectError('', Code.NotFound))).toBe(false);
	expect(retry(0, new ConnectError('', Code.Unauthenticated))).toBe(false);
	expect([0, 1, 2].map((n) => retry(n, new ConnectError('', Code.Unavailable)))).toEqual([true, true, false]);
});
it('ścieżka odrzuca plik, element z innej przestrzeni i zapętlenie', async () => {
	// trzy przypadki getEntry; każdy kończy się:
	await expect(client.fetchQuery(pathOptions(alice, 'main', 'x'))).rejects.toThrow('Nie znaleziono tego folderu.');
});
```

- [ ] **Step 2: Testy sesji** (fixture Clerka jak w `Layout.svelte.test.ts`)

```ts
it('zmiana osoby czyści dane, zanim nowe konto będzie widoczne', async () => {
	const seen: (Account | null)[] = [];
	const session = new AppSession(() => seen.push(session.account));
	await session.start();
	await expect.poll(() => session.account?.userId).toBe('alice');
	becomeBob(); fixture.listener();
	expect(session.account).toBeNull();
	expect(seen.at(-1)).toBeNull();
	await expect.poll(() => session.account).toEqual({ userId: 'bob', sessionId: 'session-bob' });
});
it('powtórzone zdarzenie tej samej sesji niczego nie czyści', async () => { /* onAccountChange wywołane tyle samo razy co przed fixture.listener() */ });
it('sesja wymagająca kroku pokazuje jego treść', async () => { /* status 'pending', task 'setup-mfa' → message 'Dokończ konfigurację weryfikacji dwuetapowej.' */ });
it('brak klucza Clerk daje błąd zamiast wiecznego wczytywania', async () => { /* status 'error' */ });
```

Dwa testy z komentarzem mają dokładnie te asercje, które opisuje komentarz.

- [ ] **Step 3: Uruchom** `pnpm test src/lib/app` → Expected: FAIL, brak modułów.
- [ ] **Step 4: Zaimplementuj.** Klucz `all` to `['cloud', userId, sessionId]`, pozostałe go rozszerzają. `staleTime` 30 s, odświeżanie po powrocie do karty domyślne. `spacesOptions` wywołuje `getMe` i `getSpaces` razem, jak dziś. Kolejność zdarzeń Clerka przenieś z `(stara)/+layout.svelte` (`syncAuthentication`), łącznie z licznikiem `authRevision`. `onAccountChange` woła się po wyzerowaniu `account`, przed sprawdzeniem nowego tokena.
- [ ] **Step 5: Uruchom** `pnpm test src/lib/app` → Expected: PASS.
- [ ] **Step 6: Commit** `Add session and data layer for the new interface`

### Task 4: Logowanie i wspólne elementy

**Files:**
- Create: `src/lib/app/AppRoot.svelte`, `src/lib/app/SignIn.svelte`, `src/lib/app/ui/{Button,Menu,Dialog,FileIcon}.svelte`, `src/lib/app/ui/UiTestShell.svelte`
- Modify: `src/routes/nowa/+layout.svelte`
- Test: `src/lib/app/AppRoot.svelte.test.ts`, `src/lib/app/ui/ui.svelte.test.ts`

**Interfaces:**
- Consumes: `AppSession`, `createAppQueryClient`.
- Produces:

```ts
AppRoot: { children: Snippet }                 // dzieci widać tylko dla 'signed-in'
Button:  { variant?: 'solid' | 'accent' | 'quiet' | 'danger'; children: Snippet } & HTMLButtonAttributes
Menu:    { label: string; items: { id: string; label: string; icon?: Component; danger?: boolean; disabled?: boolean; run: () => void }[]; trigger: Snippet }
Dialog:  { open: boolean /* bindable */; title: string; children: Snippet; footer?: Snippet }
FileIcon:{ name: string; folder: boolean; size?: number /* 25 */ }
```

- [ ] **Step 1: Testy**

`AppRoot`: `signed-out` → widoczny region `Logowanie`, brak treści dzieci; `error` → komunikat i przycisk `Spróbuj ponownie`; `signed-in` → dzieci widoczne; zmiana konta → pamięć zapytań pusta (`queryClient.getQueryCache().getAll()` równe `[]`).
`Menu`: strzałka w dół i Enter uruchamiają drugą pozycję; Escape zamyka i zwraca fokus na przycisk; przy szerokości 390 każda pozycja ma co najmniej 44 px wysokości.
`Dialog`: tytuł jest nazwą okna; Escape zamyka i zwraca fokus; przy 390 px okno przylega do dolnej krawędzi, przy 1440 px jest wyśrodkowane.
`FileIcon`: `rzut.dwg` → `file-dwg`, `a.XLSX` → `file-sheet`, `umowa.docx` → `file-doc`, `f.mp4` → `file-video`, `z.jpg` → `file-image`, `bez rozszerzenia` → `file-text`, folder → `folder`.

- [ ] **Step 2: Uruchom** `pnpm test src/lib/app` → Expected: FAIL.
- [ ] **Step 3: Zaimplementuj.** Menu i okno na `DropdownMenu` i `Dialog` z Bits UI. Tło menu `pop`, promień 14 px, szerokość 210 px, pozycje 38 px na komputerze i 46 px na telefonie. Zasłona okna `veil` z rozmyciem 7 px. Przyciski: wysokość 40 px na komputerze, 44 px na telefonie, promień 12 px. Kształty ikon plików przepisz z makiety `F-Desk`. `SignIn` montuje formularz Clerka z kolorami z tokenów i pokazuje ostrzeżenia o kluczach dostępu z obecnego układu. `AppRoot` tworzy klienta zapytań i sesję raz na zamontowanie, a przy zmianie konta woła `cancelQueries()` i `clear()`.
- [ ] **Step 4: Uruchom** `pnpm test src/lib/app` → Expected: PASS.
- [ ] **Step 5: Commit** `Add sign-in and shared controls for the new interface`

### Task 5: Rama: panel i nagłówek na telefonie

**Files:**
- Create: `src/lib/app/paths.ts`, `src/lib/app/shell/{Shell,Sidebar,PhoneHeader,NavLinks}.svelte`
- Modify: `src/routes/nowa/+layout.svelte`
- Test: `src/lib/app/paths.test.ts`, `src/lib/app/shell/Shell.svelte.test.ts`, `e2e/nowa.spec.ts`, `e2e/support/nowa.ts`

**Interfaces:**
- Produces:

```ts
// paths.ts
export type View = 'shared' | 'personal' | 'quotes' | 'trash' | 'settings';
export function viewHref(view: View, folderId?: string): string;
export function isLegacy(view: View): boolean;       // true, dopóki ekran nie istnieje w nowym interfejsie
export function currentView(pathname: string): View;
// e2e/support/nowa.ts
export function openApp(page: Page, options?: { path?: string; entries?: object[] }): Promise<void>; // Clerk i RPC jak w navigation.spec.ts
```

- [ ] **Step 1: Testy**

```ts
expect(viewHref('shared')).toBe('/nowa');
expect(viewHref('personal', 'a b')).toBe('/nowa/personal?folder=a%20b');
expect(viewHref('trash')).toBe('/trash'); // stary ekran do etapu 4
expect(currentView('/nowa/personal')).toBe('personal');
```

`Shell`: kolejność linków `Pliki wspólne, Pliki prywatne, Wyceny, Kosz, Ustawienia`; bez `PUBLIC_QUOTES_API_URL` nie ma `Wyceny`; aktywny ma `aria-current="page"`; link do starego ekranu ma `data-sveltekit-reload`; sekcja `Foldery` pokazuje foldery najwyższego poziomu bieżącej przestrzeni i pamięta zwinięcie.
E2E, telefon: przycisk `Otwórz menu` → menu widoczne, fokus w środku; Escape zamyka i oddaje fokus; przejście do `Pliki prywatne`, otwarcie menu i `page.goBack()` → menu zamknięte; każdy link ma co najmniej 44 px wysokości.

- [ ] **Step 2: Uruchom** `pnpm test src/lib/app && pnpm test:e2e --project=chromium --project=mobile nowa` → Expected: FAIL.
- [ ] **Step 3: Zaimplementuj.** Próg 900 px. Panel: 264 px, tło `panel`, prawa krawędź `line`, pozycje 38 px z promieniem 12 px, na dole `Ustawienia` i `Wyloguj`. Telefon: nagłówek na tle `panel`, treść na `canvas` z górnym promieniem 26 px, menu rozwijane spod nagłówka z pozycjami 52 px i zasłoną z rozmyciem 9 px, zamykane przy każdej zmianie adresu. Pierwszy element strony to `Przejdź do treści`. Foldery w panelu biorą pierwszą stronę `entriesOptions` z `folderId: ''`, `NAME`, `ASC`.
- [ ] **Step 4: Uruchom te same polecenia** → Expected: PASS.
- [ ] **Step 5: Commit** `Add navigation shell for the new interface`

### Task 6: Lista plików do odczytu

**Files:**
- Create: `src/lib/app/files/{FilesPage,FileList,FileRow}.svelte`, `src/lib/app/files/format.ts`, `src/routes/nowa/personal/+page.svelte`
- Modify: `src/routes/nowa/+page.svelte`, `README.md`
- Test: `src/lib/app/files/format.test.ts`, `src/lib/app/files/FilesPage.svelte.test.ts`, `e2e/nowa.spec.ts`

**Interfaces:**
- Consumes: `spacesOptions`, `entriesOptions`, `pathOptions`, `viewHref`, `FileIcon`, `openApp`.
- Produces:

```ts
FilesPage: { view: 'shared' | 'personal' }   // folder z page.url
FileList:  { entries: Entry[]; hrefFor: (folder: Entry) => string }
export function formatSize(bytes: bigint | undefined): string;
export function formatDay(at: Timestamp | undefined, now: Date): string;
export function splitName(name: string): { stem: string; ext: string };
```

- [ ] **Step 1: Testy formatów**

```ts
expect([0n, 999n, 940_000n, 5_400_000n, 1_250_000_000n].map(formatSize)).toEqual(['0 B', '999 B', '940 KB', '5,4 MB', '1,3 GB']);
expect(formatSize(undefined)).toBe('');
expect(formatDay(ts('2026-12-21T10:00:00Z'), new Date('2026-12-22T10:00:00Z'))).toBe('21 gru');
expect(formatDay(ts('2025-12-21T10:00:00Z'), new Date('2026-12-22T10:00:00Z'))).toBe('21 gru 2025');
expect(splitName('Rzut parteru.dwg')).toEqual({ stem: 'Rzut parteru', ext: '.dwg' });
expect(splitName('.env')).toEqual({ stem: '.env', ext: '' });
```

- [ ] **Step 2: Testy ekranu**

`FilesPage`: 
- pokazuje sekcje `Foldery` i `Pliki`, przy folderze jego rozmiar, bez liczby plików;
- pyta o `MODIFIED_AT`, `DESC`;
- pusty folder → `Ten folder jest pusty.`; pusta przestrzeń → `Nie ma tu jeszcze plików.`;
- błąd pierwszej strony → treść z `storageErrorMessage` i `Spróbuj ponownie`;
- błąd drugiej strony → wczytane wiersze zostają, obok `Spróbuj ponownie`, które pobiera tylko tę stronę;
- folder, którego nie ma → `Nie znaleziono tego folderu.` i link `Pliki wspólne` do `/nowa`.

E2E (chromium, firefox, mobile), oba motywy przez `page.emulateMedia({ colorScheme })`, szerokości 320, 390 i 1440:
```ts
await openApp(page, { entries: [folder('Umowy'), file('BardzoDługaNazwaBezSpacji'.repeat(8) + '.dwg')] });
await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
await expect(page.getByText('.dwg', { exact: true })).toBeInViewport();
```
oraz: otwarcie folderu zmienia adres na `?folder=<id>`, Wstecz wraca, a sam klawisz Tab i Enter też otwiera folder.

- [ ] **Step 3: Uruchom** `pnpm test src/lib/app && pnpm test:e2e nowa` → Expected: FAIL.
- [ ] **Step 4: Zaimplementuj.** Komputer: tabela z kolumnami Nazwa, Rozmiar, Zmieniono, wiersz 44 px, linia `line`, ścieżka i nagłówek 25 px. Telefon: wiersz 60 px, pod nazwą rozmiar i data, nagłówek 23 px ze strzałką powrotu. Kolumna Link, zaznaczanie, `Dodaj` i szukanie dochodzą w etapie 3, więc nie pokazujemy nieczynnych przycisków. Kliknięcie pliku w tym etapie nic nie robi i wiersz nie wygląda na klikalny. Następna strona wczytuje się przyciskiem `Pokaż więcej`.
- [ ] **Step 5: Uruchom całe CI:** `pnpm check && pnpm lint && pnpm test && pnpm test:e2e && pnpm test:e2e:quotes-layout && pnpm test:e2e:quotes-wizard && pnpm build` → Expected: PASS.
- [ ] **Step 6: Porównaj z makietą.** Zrzuty `/nowa` przy 390 i 1440 px w obu motywach obok makiety `F-Phone` i `F-Desk`. Różnice inne niż wypisane w kroku 4 popraw. Zrzuty idą do właściciela i do opisu PR.
- [ ] **Step 7: README** (jedno zdanie: nowy interfejs jest pod `/nowa`, stary na głównych adresach), commit `Show files in the new interface`, PR.
