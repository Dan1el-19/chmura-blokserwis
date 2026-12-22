# Etap 2: fundament nowego interfejsu — plan wykonania

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Stary interfejs znika, a na głównych adresach działa nowy: logowanie, nawigacja i lista plików do odczytu, na prawdziwych danych.

**Architecture:** Nowy kod mieszka w `src/lib/app` i korzysta ze wspólnej logiki, która zostaje w `src/lib`. Clerk ładuje się oficjalnym skryptem bez gotowych okien, a formularz jest nasz. Sesją zarządza jedna klasa, danymi TanStack Query z kluczem zawierającym użytkownika i sesję.

**Tech Stack:** wersje z etapu 1, `@tanstack/svelte-query` 6, Bits UI 2, Phosphor, `@fontsource-variable/figtree`.

**Spec:** [2026-12-22-nowy-interfejs-design.md](../specs/2026-12-22-nowy-interfejs-design.md), makiety: źródła `F-*` i `R11-*` w paczce opisanej w [mapie](2026-12-22-nowy-interfejs-mapa.md)

## Global Constraints

- Start po połączeniu etapu 1, od aktualnego `main`.
- Strona klienta, kosz, ustawienia i wyceny w tym etapie nie działają. Backendu nie zmieniamy.
- Wspólna logika do użycia: `api.ts`, `clerk-auth-state.ts`, `passkey-environment.ts`, `storage-error.ts`, `gen`.
- `svelte-clerk` odpada (powód w projekcie). `@clerk/clerk-js` służy tylko do typów: `import type`.
- Hasła konta testowego nie zapisujemy w repozytorium, PR ani na zrzutach.
- Komponenty nie wpisują kolorów na sztywno. Kolory tylko w `src/lib/app/app.css`.
- Motyw wynika z ustawień systemu. Niebieski tylko dla zaznaczenia i najważniejszego przycisku. Szkło tylko na dolnych paskach.
- Telefon: cele dotykowe co najmniej 44 px, pełna obsługa od 320 px, bez dolnego paska nawigacji.
- Animacje tylko przy `prefers-reduced-motion: no-preference`.
- Teksty po polsku, bez angielskich słów widocznych dla użytkownika.
- Każdy plik `.svelte` przechodzi przez `svelte-autofixer` z Svelte MCP (AGENTS.md).

## Review Focus

1. Zmiana konta w trakcie wczytywania listy: nazwy plików poprzedniej osoby nie pojawiają się ani na chwilę. (zadanie 3)
2. Powrót z Google albo adres z parametrem prowadzący na obcą stronę: po zalogowaniu zawsze zostajemy w Chmurze. (zadanie 5)
3. Podwójne kliknięcie „Zaloguj się” i wolna sieć: jedna próba, przycisk nieaktywny, wpisany e-mail nie znika. (zadanie 5)
4. Adres folderu usuniętego, przeniesionego albo z drugiej przestrzeni: komunikat i droga powrotu, nie pusta lista. (zadanie 7)
5. Bardzo długa nazwa pliku bez spacji na ekranie 320 px: strona nie przewija się w bok, rozszerzenie zostaje widoczne. (zadanie 7)
6. Zerwane połączenie przy doczytywaniu drugiej strony: wczytane pliki zostają, a obok jest „Spróbuj ponownie”. (zadanie 7)
7. Przycisk Wstecz przy otwartym menu na telefonie: menu nie zostaje otwarte nad nową stroną. (zadanie 6)

## Pliki

| Plik | Odpowiada za |
|---|---|
| `src/routes/+layout.svelte` | style, tytuł, ikona, `noindex` |
| `src/routes/(app)/+layout.svelte` | `AppRoot` i rama; tylko to, co wymaga logowania |
| `src/routes/(app)/+page.svelte`, `(app)/personal/+page.svelte` | wybór przestrzeni dla `FilesPage` |
| `src/routes/logowanie/google/+page.svelte` | powrót z logowania Google, poza `(app)`, bo działa przed zalogowaniem |
| `src/lib/app/app.css` | tokeny i style bazowe |
| `src/lib/app/auth/clerk.ts` | wczytanie skryptu Clerk |
| `src/lib/app/auth/session.svelte.ts` | stan sesji, konto, wylogowanie |
| `src/lib/app/auth/sign-in.svelte.ts` | kroki logowania i komunikaty |
| `src/lib/app/auth/SignIn.svelte`, `src/lib/app/AppRoot.svelte` | ekran logowania; co widać przed zalogowaniem i po nim |
| `src/lib/app/data/{client,keys,catalog}.ts` | zapytania do API |
| `src/lib/app/paths.ts` | adresy nowego interfejsu |
| `src/lib/app/ui/{Button,Field,Menu,Dialog,FileIcon}.svelte` | wspólne elementy |
| `src/lib/app/shell/{Shell,Sidebar,PhoneHeader,NavLinks}.svelte` | rama aplikacji |
| `src/lib/app/files/{FilesPage,FileList,FileRow}.svelte`, `format.ts` | lista plików |

---

### Task 1: Usunięcie starego interfejsu

**Files:**
- Delete: cały `src/lib/components`; `src/routes/{layout.css,settings,shares,trash,wyceny}`; `src/routes/s/[address]/{+page.svelte,+page.server.ts}`; `src/lib/{auth-context.ts,routes.ts,index.ts}`; wszystkie pliki `e2e` poza `multipart-live*`; `playwright.quotes-*.config.ts`
- Create: `src/routes/+layout.svelte` (od nowa), `src/routes/(app)/{+layout,+page}.svelte`, `src/routes/shares/+page.ts`, `e2e/app.spec.ts`
- Modify: `package.json` (skrypty `test:e2e:quotes-*`), `.github/workflows/ci.yml` (dwa kroki testów wycen), `playwright.config.ts` (`testIgnore`), `README.md`

**Zostaje bez zmian:** reszta `src/lib` z testami, `src/lib/quotes` (bez trasy do etapu 6), `src/lib/server`, endpointy `src/routes/s/[address]/*/+server.ts` z testami, przekierowanie `src/routes/main`.

- [ ] **Step 1: Test** `e2e/app.spec.ts`

```ts
test('główny adres pokazuje nowy interfejs, a stare adresy do niego prowadzą', async ({ page }) => {
	await page.goto('/');
	await expect(page.getByRole('heading', { name: 'Pliki wspólne' })).toBeVisible();
	const fonts = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--font-mono'));
	expect(fonts).not.toContain('JetBrains Mono');
	for (const [from, to] of [['/main?folder=abc', '/?folder=abc'], ['/shares', '/']]) {
		const response = await page.request.get(from, { maxRedirects: 0 });
		expect([response.status(), response.headers().location]).toEqual([308, to]);
	}
});
```

- [ ] **Step 2: Uruchom** `pnpm test:e2e --project=chromium app` → Expected: FAIL.
- [ ] **Step 3: Usuń pliki i dodaj stronę główną z samym nagłówkiem `Pliki wspólne`.** Zanim usuniesz plik z `src/lib` spoza listy, zostaw go: logikę przesyłania, podglądu i linków przejmują etapy 3–5.
- [ ] **Step 4: Uruchom** `pnpm check && pnpm lint && pnpm test && pnpm test:e2e && pnpm build` → Expected: PASS. `pnpm test` nadal obejmuje `src/lib/quotes`, `src/lib/multipart` i endpointy `/s`.
- [ ] **Step 5: Commit** `Remove the current interface`. W treści: ostatni commit ze starym kodem to `4a8cb99`, testy wycen w przeglądarce wracają w etapie 6.

### Task 2: Tokeny i font

**Files:**
- Create: `src/lib/app/app.css`
- Modify: `src/routes/+layout.svelte`, `package.json`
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
- Create: `src/lib/app/auth/{clerk.ts,session.svelte.ts}`, `src/lib/app/data/{keys,client,catalog}.ts`
- Delete: `src/lib/clerk-ui.ts` i jego test (zastępuje je `auth/clerk.ts`)
- Modify: `package.json` (`@tanstack/svelte-query` ^6.4.12), `src/app.d.ts` (jeśli opisuje okna Clerka)
- Test: `src/lib/app/auth/clerk.test.ts`, `src/lib/app/auth/session.svelte.test.ts`, `src/lib/app/data/catalog.test.ts`

**Interfaces:**
- Produces:

```ts
// auth/clerk.ts
export function clerkScriptUrl(publishableKey: string): string;
export function loadClerk(publishableKey: string): Promise<Clerk>; // jedna próba naraz, po błędzie można ponowić

// auth/session.svelte.ts
export type SessionStatus = 'loading' | 'signed-out' | 'pending' | 'signed-in' | 'error';
export type Account = { userId: string; sessionId: string };
export class AppSession {
	status: SessionStatus;             // $state, start: 'loading'
	account: Account | null;           // $state.raw, ustawione tylko dla 'signed-in'
	message: string;                   // $state, treść dla 'pending' i 'error'
	clerk: Clerk | null;               // $state.raw, ustawione po wczytaniu skryptu
	constructor(onAccountChange: () => void);
	start(): Promise<void>;            // wielokrotne wywołanie nic nie zmienia
	signOut(): Promise<void>;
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

- [ ] **Step 1: Testy danych** (`#lib/api.js` podmienione przez `vi.mock`, wzór: `git show 4a8cb99:src/lib/components/Layout.svelte.test.ts`)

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

- [ ] **Step 2: Testy skryptu i sesji** (fixture Clerka przepisz z `git show 4a8cb99:src/lib/components/Layout.svelte.test.ts`)

```ts
it('bierze skrypt z domeny zapisanej w kluczu', () => {
	expect(clerkScriptUrl(`pk_test_${btoa('clerk.example.com$')}`)).toBe('https://clerk.example.com/npm/@clerk/clerk-js@6.50.6/dist/clerk.browser.js');
	expect(() => clerkScriptUrl('sk_test_x')).toThrow('Nieprawidłowy klucz publikowalny Clerk.');
});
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
- [ ] **Step 4: Zaimplementuj.** Klucz `all` to `['cloud', userId, sessionId]`, pozostałe go rozszerzają. `staleTime` 30 s, odświeżanie po powrocie do karty domyślne. `spacesOptions` wywołuje `getMe` i `getSpaces` razem, jak dziś. Skrypt Clerk: znacznik `script` z `crossOrigin='anonymous'` i `data-clerk-publishable-key`, potem `await window.Clerk.load()` bez pakietu z gotowymi oknami. Kolejność zdarzeń Clerka przenieś z `git show 4a8cb99:src/routes/+layout.svelte` (`syncAuthentication`), łącznie z licznikiem `authRevision`. `onAccountChange` woła się po wyzerowaniu `account`, przed sprawdzeniem nowego tokena.
- [ ] **Step 5: Uruchom** `pnpm test src/lib/app` → Expected: PASS.
- [ ] **Step 6: Commit** `Add session and data layer for the new interface`

### Task 4: Wspólne elementy

**Files:**
- Create: `src/lib/app/ui/{Button,Menu,Dialog,FileIcon,Field}.svelte`, `src/lib/app/ui/UiTestShell.svelte`
- Test: `src/lib/app/ui/ui.svelte.test.ts`

**Interfaces:**
- Produces:

```ts
Button:  { variant?: 'solid' | 'accent' | 'quiet' | 'danger'; children: Snippet } & HTMLButtonAttributes
Field:   { label: string; value: string /* bindable */ } & HTMLInputAttributes
Menu:    { label: string; items: { id: string; label: string; icon?: Component; danger?: boolean; disabled?: boolean; run: () => void }[]; trigger: Snippet }
Dialog:  { open: boolean /* bindable */; title: string; children: Snippet; footer?: Snippet }
FileIcon:{ name: string; folder: boolean; size?: number /* 25 */ }
```

- [ ] **Step 1: Testy**

`Menu`: strzałka w dół i Enter uruchamiają drugą pozycję; Escape zamyka i zwraca fokus na przycisk; przy szerokości 390 każda pozycja ma co najmniej 44 px wysokości.
`Dialog`: tytuł jest nazwą okna; Escape zamyka i zwraca fokus; przy 390 px okno przylega do dolnej krawędzi, przy 1440 px jest wyśrodkowane.
`Field`: `getByLabelText` znajduje pole, a tekst w polu ma co najmniej 16 px (iPhone nie powiększa wtedy strony).
`FileIcon`: `rzut.dwg` → `file-dwg`, `a.XLSX` → `file-sheet`, `umowa.docx` → `file-doc`, `f.mp4` → `file-video`, `z.jpg` → `file-image`, `bez rozszerzenia` → `file-text`, folder → `folder`.

- [ ] **Step 2: Uruchom** `pnpm test src/lib/app` → Expected: FAIL.
- [ ] **Step 3: Zaimplementuj.** Menu i okno na `DropdownMenu` i `Dialog` z Bits UI. Tło menu `pop`, promień 14 px, szerokość 210 px, pozycje 38 px na komputerze i 46 px na telefonie. Zasłona okna `veil` z rozmyciem 7 px. Przyciski: wysokość 40 px na komputerze, 44 px na telefonie, promień 12 px. Pole: tło `fill`, promień 16 px, wysokość 48 px na komputerze i 52 px na telefonie. Kształty ikon plików przepisz z makiety `F-Desk`.
- [ ] **Step 4: Uruchom** `pnpm test src/lib/app` → Expected: PASS.
- [ ] **Step 5: Commit** `Add shared controls for the new interface`

### Task 5: Logowanie

**Files:**
- Create: `src/lib/app/auth/sign-in.svelte.ts`, `src/lib/app/auth/SignIn.svelte`, `src/lib/app/AppRoot.svelte`, `src/routes/logowanie/google/+page.svelte`, `e2e/support/app.ts`
- Modify: `src/routes/(app)/+layout.svelte`, `e2e/app.spec.ts` (od tego zadania test z zadania 1 zaczyna od `openApp`)
- Test: `src/lib/app/auth/sign-in.svelte.test.ts`, `src/lib/app/AppRoot.svelte.test.ts`, `e2e/sign-in.spec.ts`

**Interfaces:**
- Consumes: `AppSession`, `createAppQueryClient`, `Button`, `Field`, `FileIcon`.
- Produces:

```ts
// auth/sign-in.svelte.ts
export type SignInStep = 'password' | 'code' | 'reset';
export class SignInFlow {
	step: SignInStep;        // $state, start: 'password'
	email: string;           // $state, zostaje przy zmianie kroku
	error: string;           // $state, pusty tekst oznacza brak błędu
	busy: boolean;           // $state; gdy true, kolejne wywołania nic nie robią
	constructor(clerk: Clerk);
	submitPassword(password: string): Promise<void>;
	startReset(): Promise<void>;
	submitCode(code: string, newPassword?: string): Promise<void>;
	resendCode(): Promise<void>;
	google(returnTo: string): Promise<void>;
	passkey(): Promise<void>;
	back(): void;
}
export function safeReturnPath(value: string | null): string;   // '/' dla wszystkiego poza własną ścieżką
AppRoot: { children: Snippet }                                  // dzieci widać tylko dla 'signed-in'
// e2e/support/app.ts
export function openApp(page: Page, options?: { path?: string; signedIn?: boolean; entries?: object[] }): Promise<void>; // Clerk i RPC jak w git show 4a8cb99:e2e/navigation.spec.ts
```

Wywołania Clerk (`clerk.client.signIn`, wersja 6.50.6):

| Metoda | Wywołania |
|---|---|
| `submitPassword` | `create({ strategy: 'password', identifier, password })` |
| status `needs_client_trust` | `prepareSecondFactor` dla czynnika `email_code` z `supportedSecondFactors`, krok `code`; `submitCode` → `attemptSecondFactor({ strategy: 'email_code', code })` |
| `startReset` | `create({ identifier })`, potem `prepareFirstFactor` dla `reset_password_email_code` z `supportedFirstFactors`, krok `reset`; `submitCode` → `attemptFirstFactor({ strategy: 'reset_password_email_code', code, password })` |
| status `complete` | `clerk.setActive({ session: createdSessionId })` |
| `passkey` | `authenticateWithPasskey()` |
| `google` | `authenticateWithRedirect({ strategy: 'oauth_google', redirectUrl: '/logowanie/google?powrot=<ścieżka>', redirectUrlComplete: <ścieżka> })` |
| strona powrotu | `handleRedirectCallback({ transferable: false, signInUrl: '/?logowanie=google', signInForceRedirectUrl: safeReturnPath(powrot) })` |

| Co zwrócił Clerk | Tekst |
|---|---|
| `form_identifier_not_found` albo `form_password_incorrect` | E-mail lub hasło jest nieprawidłowe. |
| `form_identifier_not_found` w `startReset` | Nie udało się wysłać kodu na ten adres. |
| `user_locked` | Konto jest zablokowane po wielu nieudanych próbach. Spróbuj ponownie za godzinę. |
| `form_password_pwned` przy logowaniu | To hasło wyciekło z innego serwisu. Użyj „Nie pamiętam hasła”, żeby ustawić nowe. |
| `too_many_requests` | Za dużo prób. Odczekaj chwilę i spróbuj ponownie. |
| inny błąd pola `code` | Kod jest nieprawidłowy lub wygasł. |
| inny błąd pola `password` w kroku `reset` | To hasło jest za słabe. Użyj dłuższego. |
| `passkey_retrieval_cancelled` | brak komunikatu |
| powrót z `?logowanie=google` | Nie udało się zalogować przez Google. To konto może nie mieć dostępu do Chmury. |
| status inny niż w tabeli wyżej | To konto wymaga kroku, którego Chmura nie obsługuje. Napisz do administratora. |
| wszystko inne | Nie udało się zalogować. Sprawdź połączenie i spróbuj ponownie. |

- [ ] **Step 1: Testy kroków** (`clerk` jako atrapa z powyższymi metodami)

```ts
it('złe hasło i nieznany e-mail wyglądają tak samo', async () => {
	for (const code of ['form_password_incorrect', 'form_identifier_not_found']) {
		signIn.create.mockRejectedValueOnce({ errors: [{ code }] });
		await flow.submitPassword('x');
		expect([flow.step, flow.error]).toEqual(['password', 'E-mail lub hasło jest nieprawidłowe.']);
	}
});
it('nowe urządzenie wymaga kodu z e-maila', async () => {
	signIn.create.mockResolvedValue({ status: 'needs_client_trust', supportedSecondFactors: [{ strategy: 'email_code', emailAddressId: 'e1' }] });
	await flow.submitPassword('dobre');
	expect(signIn.prepareSecondFactor).toHaveBeenCalledWith({ strategy: 'email_code', emailAddressId: 'e1' });
	expect(flow.step).toBe('code');
	signIn.attemptSecondFactor.mockResolvedValue({ status: 'complete', createdSessionId: 's1' });
	await flow.submitCode('123456');
	expect(clerk.setActive).toHaveBeenCalledWith({ session: 's1' });
});
it('druga próba w trakcie pierwszej nic nie wysyła', async () => {
	signIn.create.mockReturnValue(new Promise(() => {}));
	void flow.submitPassword('a'); void flow.submitPassword('a');
	expect(signIn.create).toHaveBeenCalledTimes(1);
});
it('po zalogowaniu nie da się wyjść poza Chmurę', () => {
	expect(safeReturnPath('/personal?folder=a')).toBe('/personal?folder=a');
	for (const bad of [null, '', 'https://zly.pl', '//zly.pl', '/\\zly.pl', '/logowanie/google']) expect(safeReturnPath(bad)).toBe('/');
});
```

Dodatkowo po jednym teście na: zmianę hasła (`attemptFirstFactor` dostaje kod i nowe hasło, potem `setActive`), każdy wiersz tabeli komunikatów, `back()` zachowujące e-mail.

- [ ] **Step 2: Testy ekranu**

`AppRoot`: `signed-out` → nagłówek `Zaloguj się`, brak treści dzieci; `pending` → treść z sesji i przycisk `Wyloguj`; `error` → komunikat i przycisk `Spróbuj ponownie`; `signed-in` → dzieci widoczne; zmiana konta → `queryClient.getQueryCache().getAll()` równe `[]`.
E2E (chromium, firefox, mobile), oba motywy, 320, 390 i 1440 px: brak przewijania w bok; cele co najmniej 44 px; Enter w polu hasła wysyła formularz; błąd ma `role="alert"`; po przejściu do kodu fokus jest w polu kodu; bez WebAuthn nie ma przycisku klucza dostępu; pola mają `autocomplete` `username webauthn`, `current-password`, `one-time-code` i `new-password`.

E2E strony powrotu: `/logowanie/google?powrot=%2Fpersonal` bez sesji woła `handleRedirectCallback` z parametrami z tabeli i nie pokazuje formularza hasła.

- [ ] **Step 3: Uruchom** `pnpm test src/lib/app && pnpm test:e2e sign-in` → Expected: FAIL.
- [ ] **Step 4: Zaimplementuj według makiet `R11-In` i `R11-PIn`.** Komputer: panel 380 px z formularzem na `panel`, obok `canvas` z chmurą w kolorze `folder` (krycie 17%) i trzema ikonami plików. Telefon: nagłówek na `panel`, formularz na `canvas` z górnym promieniem 26 px. Znak Google w jego własnych kolorach to jedyny wyjątek od zakazu kolorów w komponentach: zapisz go jako `src/lib/app/auth/google.svg`. `AppRoot` tworzy klienta zapytań i sesję raz na zamontowanie, a przy zmianie konta woła `cancelQueries()` i `clear()`.
- [ ] **Step 5: Uruchom te same polecenia** → Expected: PASS.
- [ ] **Step 6: Sprawdź na prawdziwym Clerku** kontem testowym na `http://localhost:3000`: hasło, złe hasło, kod na nowym urządzeniu (okno prywatne), zmiana hasła, wylogowanie, a po włączeniu w instancji także klucz dostępu i Google. Wynik każdej drogi zapisz w PR: działa, nie działa albo nie sprawdzono z powodem.
- [ ] **Step 7: Commit** `Add sign-in to the new interface`

### Task 6: Rama: panel i nagłówek na telefonie

**Files:**
- Create: `src/lib/app/paths.ts`, `src/lib/app/shell/{Shell,Sidebar,PhoneHeader,NavLinks}.svelte`
- Modify: `src/routes/(app)/+layout.svelte`
- Test: `src/lib/app/paths.test.ts`, `src/lib/app/shell/Shell.svelte.test.ts`, `e2e/app.spec.ts`

**Interfaces:**
- Produces:

```ts
// paths.ts
export type View = 'shared' | 'personal';       // 'trash' i 'settings' dochodzą w etapie 4, 'quotes' w etapie 6
export function viewHref(view: View, folderId?: string): string;
export function currentView(pathname: string): View;
```

- [ ] **Step 1: Testy**

```ts
expect(viewHref('shared')).toBe('/');
expect(viewHref('personal', 'a b')).toBe('/personal?folder=a%20b');
expect(currentView('/personal')).toBe('personal');
```

`Shell`: linki `Pliki wspólne, Pliki prywatne` i nic poza nimi; aktywny ma `aria-current="page"`; `Wyloguj` woła `signOut`; sekcja `Foldery` pokazuje foldery najwyższego poziomu bieżącej przestrzeni i pamięta zwinięcie.
E2E, telefon: przycisk `Otwórz menu` → menu widoczne, fokus w środku; Escape zamyka i oddaje fokus; przejście do `Pliki prywatne`, otwarcie menu i `page.goBack()` → menu zamknięte; każdy link ma co najmniej 44 px wysokości.

- [ ] **Step 2: Uruchom** `pnpm test src/lib/app && pnpm test:e2e --project=chromium --project=mobile app` → Expected: FAIL.
- [ ] **Step 3: Zaimplementuj.** Próg 900 px. Panel: 264 px, tło `panel`, prawa krawędź `line`, pozycje 38 px z promieniem 12 px, na dole `Wyloguj`. Ekrany z późniejszych etapów nie mają jeszcze pozycji w menu. Telefon: nagłówek na tle `panel`, treść na `canvas` z górnym promieniem 26 px, menu rozwijane spod nagłówka z pozycjami 52 px i zasłoną z rozmyciem 9 px, zamykane przy każdej zmianie adresu. Pierwszy element strony to `Przejdź do treści`. Foldery w panelu biorą pierwszą stronę `entriesOptions` z `folderId: ''`, `NAME`, `ASC`.
- [ ] **Step 4: Uruchom te same polecenia** → Expected: PASS.
- [ ] **Step 5: Commit** `Add navigation shell for the new interface`

### Task 7: Lista plików do odczytu

**Files:**
- Create: `src/lib/app/files/{FilesPage,FileList,FileRow}.svelte`, `src/lib/app/files/format.ts`, `src/routes/(app)/personal/+page.svelte`
- Modify: `src/routes/(app)/+page.svelte`, `README.md`, `docs/frontend-state.md`, `docs/ui-guidelines.md`
- Test: `src/lib/app/files/format.test.ts`, `src/lib/app/files/FilesPage.svelte.test.ts`, `e2e/app.spec.ts`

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
- folder, którego nie ma → `Nie znaleziono tego folderu.` i link `Pliki wspólne` do `/`.

E2E (chromium, firefox, mobile), oba motywy przez `page.emulateMedia({ colorScheme })`, szerokości 320, 390 i 1440:
```ts
await openApp(page, { entries: [folder('Umowy'), file('BardzoDługaNazwaBezSpacji'.repeat(8) + '.dwg')] });
await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
await expect(page.getByText('.dwg', { exact: true })).toBeInViewport();
```
oraz: otwarcie folderu zmienia adres na `?folder=<id>`, Wstecz wraca, a sam klawisz Tab i Enter też otwiera folder.

- [ ] **Step 3: Uruchom** `pnpm test src/lib/app && pnpm test:e2e app` → Expected: FAIL.
- [ ] **Step 4: Zaimplementuj.** Komputer: tabela z kolumnami Nazwa, Rozmiar, Zmieniono, wiersz 44 px, linia `line`, ścieżka i nagłówek 25 px. Telefon: wiersz 60 px, pod nazwą rozmiar i data, nagłówek 23 px ze strzałką powrotu. Kolumna Link, zaznaczanie, `Dodaj` i szukanie dochodzą w etapie 3, więc nie pokazujemy nieczynnych przycisków. Kliknięcie pliku w tym etapie nic nie robi i wiersz nie wygląda na klikalny. Następna strona wczytuje się przyciskiem `Pokaż więcej`.
- [ ] **Step 5: Uruchom całe CI:** `pnpm check && pnpm lint && pnpm test && pnpm test:e2e && pnpm proto:check && pnpm build` → Expected: PASS.
- [ ] **Step 6: Porównaj z makietą.** Zrzuty listy i logowania przy 390 i 1440 px w obu motywach obok makiet `F-Phone`, `F-Desk`, `R11-PIn` i `R11-In`. Różnice inne niż wypisane w kroku 4 popraw. Zrzuty z atrapą danych idą do właściciela i do opisu PR.
- [ ] **Step 7: Dokumentacja, commit, PR.** W README, `docs/frontend-state.md` i `docs/ui-guidelines.md` zastąp opis starego interfejsu opisem nowego i napisz, co jeszcze nie działa. Commit: `Show files in the new interface`. W opisie PR na górze: po połączeniu znikają kosz, ustawienia, wyceny i strona klienta, a wracają w etapach 4–6.
- [ ] **Step 8: Po połączeniu** właściciel sprawdza na produkcji hasło, Google, klucz dostępu, kod na nowym urządzeniu i zmianę hasła. Klucz produkcyjny działa tylko na tej domenie, więc wcześniej się tego nie sprawdzi. Powrót: przywrócenie poprzedniego wdrożenia w panelu Cloudflare.
