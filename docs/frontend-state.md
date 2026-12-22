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

## Changes

`Changes` (`data/changes.svelte.ts`) shows a rename, a move or a move to trash before the
server answers. The pending change lies over the query data instead of being written into it,
so a list that was requested earlier cannot bring an old state back, and a failed change
takes back only itself. After an answer the lists refresh and then the overlay goes away.
An action on many files goes out in batches of 100. After a lost connection the same request
is repeated once with the same id, so it never runs twice.

Restoring from the trash goes out as one request. What it refuses is sent again one by one,
because only that request brings back an entry whose folder is gone. An entry whose name is
taken comes back to the page, which asks what to do. Deleting for good shows nothing before
the server answers.

## Links

`sharesOptions` (`data/shares.ts`) loads every link of a space, and the file list matches them
to entries. If that fails, the files still work. `ShareActions` keeps the id and the address
of an attempt with an unknown result, so trying again cannot make a second link. A new address
is made of the file name and 8 random characters. Only changed fields are sent. When the server
refuses a change, the window loads the link again: a new revision means someone else changed
it, the same one means the link has ended and only a new one helps. The page for clients,
`/s/...`, comes back in stage 5.

## Uploads

`Transfers` (`data/transfers.svelte.ts`) holds one `UploadManager` for the signed-in person.
It lives in `Workspace`, above the pages, so uploads go on while the person moves around.
Signing out stops them and forgets the names. Every file keeps the folder it was added to.
Taken names are found before anything is sent. Large files go in parts; what was confirmed
is kept in IndexedDB, and after a reload the person chooses the same file again to finish.
The browser warns before closing the tab only while bytes are being sent.
The place chosen in the settings (`data/upload-mode.ts`) is read when files are added, and
files already added keep theirs.

## Settings

Limits are saved against the version the person was looking at. If someone saved a newer one,
the form shows it and sends nothing again. Unsaved values live in `LimitsDraft` in `Workspace`
until the app closes.

## Addresses

`paths.ts` builds every link: `/` for shared and `/personal` for private files, with
`?folder=<id>` inside a folder, `/trash` with `?pliki=prywatne` for private files, and
`/settings`. The address alone decides what is shown, so direct links and
the Back button need no extra state. Search adds `&szukaj=<text>`. An open preview is kept in
the history entry (`page.state.podglad`), so Back closes it and leaves the list in place. `/main` and `/shares` lead to `/` permanently; `/wyceny`
does so temporarily, until stage 6. Whether the folder list in the side panel is collapsed is
kept in `localStorage`, and so are the sort order and the file kind filter.

## Verification

- `pnpm check`, `pnpm lint`, `pnpm test`, `pnpm build`.
- `pnpm test:e2e` runs the built app in Chromium, Firefox and a phone-sized Chromium.
  `e2e/support/app.ts` replaces Clerk and the API, so a pass says nothing about the real
  Clerk or production. Those need a separate check with a test account.
