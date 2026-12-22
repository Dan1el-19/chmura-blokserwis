# Frontend state and navigation

Describes the new interface in `src/lib/app`. The README lists what it cannot do yet.

## Session

`AppRoot` creates one `AppSession` and one TanStack Query client. Nothing about a person is
kept in a module, so nothing can leak between accounts or server requests.

`auth/clerk.ts` loads the official Clerk script from the domain in the publishable key,
without Clerk's own windows. `AppSession` follows its events. When the person or session
changes, it first drops the account and clears every query, and only then checks the new
token. A late answer for the previous person is ignored. A repeated event for the same
session changes nothing. The content below `AppRoot` exists only while someone is signed
in and is rebuilt for every account.

`SignInFlow` holds the steps of the form and all its messages. A wrong password and an
unknown address read the same. The Google return page, `/logowanie/google`, is outside the
signed-in layout. It gives Clerk an address of this app for every outcome, because Clerk
opens its hosted pages for any address it was not given. `safeReturnPath` accepts only paths
of this app.

## Data

Every query key starts with the person and session (`data/keys.ts`). Data counts as fresh
for 30 seconds, then refreshes when its view opens, the tab returns or the connection is
back. Network errors are retried twice; missing access, a missing item or an expired session
are not. Offline requests fail with a message instead of waiting.

Lists load 50 entries at a time. An entry that moved between pages appears once. If a later
page fails, the loaded entries stay and only that page is retried. Folder sizes are the
totals calculated by the backend.

## Addresses

`paths.ts` builds every link: `/` for shared and `/personal` for private files, with
`?folder=<id>` inside a folder. The address alone decides what is shown, so direct links and
the Back button need no extra state. `/main` and `/shares` lead to `/` permanently; `/wyceny`
does so temporarily, until stage 6. Whether the folder list in the side panel is collapsed is
kept in `localStorage`; nothing else is stored in the browser.

## Verification

- `pnpm check`, `pnpm lint`, `pnpm test`, `pnpm build`.
- `pnpm test:e2e` runs the built app in Chromium, Firefox and a phone-sized Chromium.
  `e2e/support/app.ts` replaces Clerk and the API, so a pass says nothing about the real
  Clerk or production. Those need a separate check with a test account.
