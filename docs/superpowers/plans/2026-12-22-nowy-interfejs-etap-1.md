# Etap 1: aktualizacja technologii — plan wykonania

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Obecna aplikacja działa na najnowszych wersjach bibliotek, bez zmiany wyglądu i zachowania.

**Architecture:** Dwa pull requesty. 1a (zadania 1–3) podnosi biblioteki i zostawia obecne polecenie wdrożenia. 1b (zadanie 4) przechodzi na adapter 10 i `cf`. Całość sprawdzono wcześniej na kopii poza repozytorium.

**Tech Stack:** Svelte 5.63, SvelteKit 3.5, Vite 8.4, Tailwind 4.3, Vitest 5, TypeScript 7.1 (sprawdzanie) i 6 (ESLint), adapter Cloudflare 9, potem 10.

**Spec:** [2026-12-22-nowy-interfejs-design.md](../specs/2026-12-22-nowy-interfejs-design.md)

## Global Constraints

- Wygląd i zachowanie obecnej aplikacji się nie zmieniają.
- Wersje pakietów za flagami eksperymentalnymi przypięte dokładnie: `svelte`, `@sveltejs/kit`, `@sveltejs/ts-content-mapper`, `@typescript/native`, `svelte-check`, `@sveltejs/adapter-cloudflare`, `cf`.
- TypeScript 6 zostaje pod nazwą `typescript`, bo `typescript-eslint` obsługuje wersje poniżej 6.1. ESLint zostaje.
- Połączenie z `main` to wdrożenie na produkcję. Łączy właściciel.
- Start 1a: po połączeniu PR #7, od aktualnego `main`. Start 1b: po udanym wdrożeniu 1a.

## Review Focus

1. Zalogowany użytkownik z otwartą kartą podczas wdrożenia: następne przejście wczytuje nową wersję, a nie błąd brakującego pliku. (zadanie 3, krok 4)
2. Link klienta `/s/...` z hasłem: ciasteczko i pobieranie działają po zmianie wersji SvelteKit. (zadanie 3, krok 4)
3. Domena `chmura.blokserwis.pl` i zmienne produkcyjne nie zmieniają się przy zmianie formatu konfiguracji. (zadanie 4, krok 5)
4. Niedokończone przesyłania zapisane w przeglądarce przed aktualizacją dają się wznowić. (zadanie 3, krok 4)
5. Firefox i kreator wycen, których nie sprawdzono na kopii. (zadanie 1, krok 6)

---

### Task 1: Najnowsze biblioteki, adapter 9 i Vitest 5

**Interfejs testów:** testy w przeglądarce budują aplikację i chodzą na `vite preview`, nie na serwerze deweloperskim.

**Files:**
- Modify: `package.json`, `pnpm-lock.yaml`, `wrangler.jsonc`, `vite.config.ts`, `worker-configuration.d.ts`
- Modify: `src/lib/components/StorageSettingsPage.svelte.test.ts` (3 miejsca), `src/lib/quotes/QuoteEditor.svelte.test.ts` (3 miejsca)

**Interfaces:**
- Produces: `test.projects[client].browser.locators.exact === false`; w testach `toMatchTextContent` dla dopasowania fragmentu.

- [ ] **Step 1: Ustaw wersje w `package.json`**

Dokładne: `svelte` 5.63.0, `@sveltejs/kit` 3.5.3, `svelte-check` 4.8.1, `@sveltejs/adapter-cloudflare` 9.1.0, `@bufbuild/protobuf` i `@bufbuild/protoc-gen-es` 2.17.0, `@connectrpc/connect` i `@connectrpc/connect-web` 2.4.2, `@clerk/clerk-js` 6.50.6.
Z `^`: `@sveltejs/vite-plugin-svelte` 7.3.3, `vite` 8.4.5, `vitest` i `@vitest/browser-playwright` 5.1.2, `vitest-browser-svelte` 3.1.0, `tailwindcss` i `@tailwindcss/vite` 4.3.5, `eslint` 10.17.0, `eslint-plugin-svelte` 3.24.1, `typescript-eslint` 8.76.0, `globals` 17.15.0, `playwright` 1.66.1, `wrangler` 4.176.1, `bits-ui` 2.24.3, `svelte-sonner` 1.2.3.
Bez zmian: `typescript` ^6.0.3, `@types/node` ^24, `pdfjs-dist`, `phosphor-svelte`, `spark-md5`.

Run: `pnpm install && pnpm proto:generate && git diff --stat src/lib/gen`
Expected: instalacja bez błędów. Jeśli `src/lib/gen` się zmienił, zmiana wchodzi do tego samego commita.

- [ ] **Step 2: Zobacz, co pęka**

Run: `pnpm build`
Expected: FAIL, adapter 9 odrzuca `main` w `wrangler.jsonc`.

- [ ] **Step 3: Popraw konfigurację**

W `wrangler.jsonc` usuń tylko wiersz `"main"`. W `package.json` skrypt `preview`: `wrangler dev --port 4173` (adapter zapisuje konfigurację, do której `wrangler` trafia sam). Uruchom `pnpm gen`.

Run: `pnpm build && pnpm exec wrangler deploy --dry-run`
Expected: oba kończą się kodem 0, a lista zmiennych zawiera `PUBLIC_CLOUD_API_URL ("https://api.blokserwis.pl")`.

- [ ] **Step 4: Zobacz, które testy pękają**

Run: `pnpm test`
Expected: FAIL. Vitest 5 domyślnie szuka po dokładnej nazwie, a `toHaveTextContent` nie przyjmuje fragmentu ani wyrażenia regularnego.

- [ ] **Step 5: Dostosuj testy do Vitest 5**

W `vite.config.ts` w projekcie `client` dodaj `browser.locators: { exact: false }`. W obu plikach testów zamień `toHaveTextContent` na `toMatchTextContent` tam, gdzie test sprawdza fragment. Treść oczekiwań bez zmian.

Run: `pnpm test`
Expected: PASS, 282 testy (tyle samo co przed zmianą).

- [ ] **Step 6: Całe CI lokalnie**

Run: `pnpm check`, `pnpm lint`, `pnpm test:e2e`, `pnpm test:e2e:quotes-layout`, `pnpm test:e2e:quotes-wizard`, `pnpm proto:check`
Expected: wszystkie PASS, w tym Firefox. Test, który przechodził na `main`, a tu nie przechodzi, naprawiamy w przyczynie, nie w oczekiwaniu.

- [ ] **Step 7: Commit** `Update libraries to current releases`

### Task 2: Sprawdzanie typów przez TypeScript 7

**Files:**
- Modify: `package.json`, `pnpm-lock.yaml`, `tsconfig.json`

**Interfaces:**
- Produces: `pnpm check` i `pnpm check:watch` używają TypeScript 7.

- [ ] **Step 1: Dodaj pakiety**

`"@typescript/native": "npm:typescript@7.1.2"`, `"@sveltejs/ts-content-mapper": "0.2.1"`.

- [ ] **Step 2: Skonfiguruj**

`tsconfig.json`: `"contentMappers": [{ "package": "@sveltejs/ts-content-mapper", "include": ["src/**/*"] }]`. W skryptach `check` i `check:watch` dodaj `--tsgo` do `svelte-check`.

- [ ] **Step 3: Sprawdź, że błędy nadal są łapane**

Dopisz tymczasowo `export const x: number = 'a';` w `src/lib/routes.ts` i `const y: number = 'a';` w skrypcie `src/lib/components/ui/PageHeader.svelte`.
Run: `pnpm check` → Expected: FAIL, dwa błędy w tych plikach. Cofnij oba dopiski.
Run: `pnpm check && pnpm lint` → Expected: 0 błędów, 14 ostrzeżeń o `{@const}` i `class:`.

- [ ] **Step 4: Commit** `Check types with TypeScript 7`

### Task 3: Flagi eksperymentalne, dokumentacja, wdrożenie 1a

**Files:**
- Modify: `vite.config.ts`, `README.md`, `docs/frontend-state.md` (tylko jeśli opisuje wersje)

**Interfaces:**
- Produces: `await` w komponentach oraz pliki `*.remote.ts` są dozwolone w całym projekcie.

- [ ] **Step 1: Włącz flagi**

W `sveltekit({...})`: `experimental: { remoteFunctions: true }` i `compilerOptions.experimental: { async: true }`.

- [ ] **Step 2: Powtórz pełny zestaw z zadania 1, krok 6, i `pnpm build`**

Expected: PASS.

- [ ] **Step 3: README**

W „Automatic deployment” popraw opis: adapter tworzy konfigurację w `.svelte-kit/cloudflare/worker`, `wrangler.jsonc` pozostaje źródłem nazwy, domeny i zmiennych, polecenie wdrożenia bez zmian. Dodaj zdanie o dwóch wersjach TypeScript i powodzie.

- [ ] **Step 4: Commit, PR, sprawdzenie po połączeniu przez właściciela**

Commit: `Enable experimental Svelte features`. PR do `main`. Przed połączeniem właściciel zostawia otwartą kartę ze starą wersją i jedno wstrzymane przesyłanie. Po wdrożeniu właściciel sprawdza na produkcji:
1. stara karta: przejście do innego widoku działa,
2. wstrzymane przesyłanie można wznowić,
3. link klienta z hasłem otwiera się i plik się pobiera,
4. nowe przesłanie, zmiana nazwy i kosz działają.

Powrót w razie problemu: przywrócenie poprzedniego wdrożenia w panelu Cloudflare, potem cofnięcie PR.

### Task 4 (osobny PR, 1b): Adapter 10 i `cf`

**Files:**
- Create: `cloudflare.config.ts`
- Delete: `wrangler.jsonc`, `worker-configuration.d.ts`
- Modify: `package.json`, `pnpm-lock.yaml`, `pnpm-workspace.yaml`, `tsconfig.json`, `eslint.config.js`, `.gitignore`, `README.md`

**Interfaces:**
- Produces: `pnpm build` tworzy `.cloudflare/output`; typy środowiska w `.cloudflare/types/index.d.ts`, tworzone przez `svelte-kit sync`.

- [ ] **Step 1: Sprawdź, czy ostrzeżenie zniknęło**

Run: `pnpm view cf version` i `pnpm view @sveltejs/adapter-cloudflare version`, potem przeczytaj https://svelte.dev/docs/kit/adapter-cloudflare.
Expected: wydanie nie starsze niż `cf` 1.3.0 i adapter 10.0.1. Weź najnowsze i przypnij dokładnie. Jeśli `cf` blokuje świeżość wydania, dopisz tę jedną wersję w `minimumReleaseAgeExclude` w `pnpm-workspace.yaml`.

- [ ] **Step 2: Napisz `cloudflare.config.ts`**

```ts
import { bindings, defineConfig } from 'cf/config';

export default defineConfig({
	worker: {
		name: 'chmura-blokserwis',
		compatibilityDate: '2026-10-22',
		compatibilityFlags: ['nodejs_als'],
		workersDev: false,
		previewUrls: false,
		domains: ['chmura.blokserwis.pl'],
		env: {
			PUBLIC_CLERK_PUBLISHABLE_KEY: bindings.text('pk_live_Y2xlcmsuYXV0aC5ibG9rc2Vyd2lzLnBsJA'),
			PUBLIC_QUOTES_API_URL: bindings.text('https://api.unisource.pl'),
			PUBLIC_CLOUD_API_URL: bindings.text('https://api.blokserwis.pl'),
			ASSETS: bindings.assets()
		}
	}
});
```

Gałąź podglądów z `wrangler.jsonc` pomijamy, bo podglądy są wyłączone.

- [ ] **Step 3: Skrypty i typy**

`build`: `vite build`. `deploy`: `pnpm build && cf deploy --prebuilt`. `preview`: `vite preview --port 4173`. `check`: `svelte-kit sync && svelte-check --tsgo --tsconfig ./tsconfig.json`. Usuń `gen`. W `tsconfig.json` zamień `./worker-configuration.d.ts` na `./.cloudflare/types/index.d.ts`. Dodaj `/.cloudflare` do `.gitignore`. Usuń z `eslint.config.js` wpis o `worker-configuration.d.ts`. `wrangler` zostaje w zależnościach, bo używa go `workers/auth-domain`.

- [ ] **Step 4: Sprawdź z czystego katalogu**

Run: `rm -rf .svelte-kit .cloudflare && pnpm check && pnpm lint && pnpm test && pnpm build && pnpm test:e2e`
Expected: PASS.

- [ ] **Step 5: Próbne wdrożenie**

Run: `pnpm exec cf deploy --prebuilt --dry-run`
Expected: kod 0, trzy zmienne o wartościach z kroku 2 i zasób `ASSETS`.

- [ ] **Step 6: README, commit, PR**

Tabela w README: polecenie wdrożenia `npx cf deploy --prebuilt`. Commit: `Deploy with the Cloudflare CLI`. W opisie PR na górze:

> Tuż przed połączeniem: Cloudflare → Workers → chmura-blokserwis → Settings → Builds → Deploy command → `npx cf deploy --prebuilt`.
> Powrót: `npx wrangler deploy` i cofnięcie tego PR.

- [ ] **Step 7: Po połączeniu**

Właściciel potwierdza w historii buildów udane wdrożenie właściwego commita i powtarza listę z zadania 3, krok 4.
