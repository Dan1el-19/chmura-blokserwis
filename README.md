# Chmura Blokserwis

SvelteKit frontend for the UniSourceCFL file API. UniSourceCFL remains the
backend name; the product shown to users is Chmura Blokserwis.

## Local development

1. Copy `.env.example` to `.env` and set a Clerk development publishable key.
2. Start the UniSourceCFL Worker on `http://localhost:8787` with its local D1
   migrations applied.
3. Run `pnpm dev`; Vite serves the app at `http://localhost:3000`, the exact
   development origin allowed by the Worker and R2.

The browser obtains a production Clerk session token and sends it as
`Authorization: Bearer ...` to the ConnectRPC API. For local development use
the development Clerk instance consistently in both projects.

New uploads use the controlled target URL and headers returned by the API:
R2 receives bytes through the backend Worker and RustFS through the upload
gateway. Downloads use signed URLs for the file's recorded storage location.

## State of the interface

The interface is being rebuilt from scratch in `src/lib/app`; the stages are in the
[work map](docs/superpowers/plans/2026-12-22-nowy-interfejs-mapa.md).

Working: sign-in (password, new-device code, password reset, Google, passkey), shared and
private files, folders, search, sorting, preview, download, upload (also of large files),
renaming, moving, moving to trash with undo, actions on many files at once, links to files
and folders, the trash, and settings.

Not there yet: the client page at `/s/...` (stage 5), so links can be made but not opened,
and quotes (stage 6). The last commit with the previous interface is `4a8cb99`. The
interface needs a backend that searches inside a folder (`SearchEntries.parentId`).

## Cloudflare deployment

The app serves `https://chmura.blokserwis.pl`, uses the API at
`https://api.blokserwis.pl`, and sends storage transfers to
`https://s3.blokserwis.pl`. Clerk remains the existing UniSource ID application
on `auth.blokserwis.pl`. The legacy `cloud.blokserwis.pl` and workers.dev app
URLs are disabled as part of the cutover.

## Automatic deployment from GitHub

The production Worker is named `chmura-blokserwis`. It was renamed from
`unisource-cloud` on 2026-11-05, keeping its Worker ID and deployment history.
Cloudflare Workers Builds is connected to `Dan1el-19/chmura-blokserwis`, production
branch `main`. The former `Dan1el-19/unisource-cloud` repository no longer triggers
production deployments. Production uses these settings:

| Setting | Value |
| --- | --- |
| Root directory | `/` |
| Build command | `pnpm run build` |
| Deploy command | `npx cf deploy --prebuilt` |
| Package manager | `pnpm@12.14.0` from `package.json` |
| Build paths | `*`, without exclusions |

Cloudflare installs dependencies, builds the SvelteKit application into
`.cloudflare/output`, then deploys that output with the Worker and its static
assets. The build and deployment are separate steps; `--prebuilt` keeps the deploy
command from rebuilding the application. Wrangler cannot deploy this output.

`cloudflare.config.ts` is the source of the Worker name, domain and public
variables. Only a build in the default `production` mode carries the production
addresses. `pnpm dev` and browser tests (`vite build --mode e2e`) take them from the
shell and `.env`, and a missing one stays empty. `pnpm preview` serves the last build
with the addresses it was built with, so after `pnpm build` it talks to production.

A new push to `main` triggers deployment. Connecting a repository after an
existing commit does not provide evidence that this commit has been built;
check the Worker's Builds history for the exact Git SHA and a successful
production deployment. GitHub Actions runs quality checks separately and does
not deploy the Worker.

Automatic non-main branch deployments and Workers Previews are disabled.

See the [Workers Builds configuration](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/)
and [build image/package manager selection](https://developers.cloudflare.com/workers/ci-cd/builds/build-image/).

## API snapshot

`proto/` is a pinned snapshot of the backend's public protobuf contract, not a
shared workspace or monorepo. Its source revision is recorded in
[`proto/SNAPSHOT.md`](proto/SNAPSHOT.md). Install Buf CLI 1.75.0 and run
`pnpm proto:generate` after deliberately updating the snapshot from
UniSourceCFL. Generated descriptors are checked in under `src/lib/gen`.

Run `pnpm proto:check:backend /absolute/path/to/UniSourceCFL` with the intended
backend revision checked out before publishing a synchronized update. It
compares all `.proto` paths and contents, including added and removed files,
then verifies the generated client. Normal `pnpm proto:check` also verifies
generation in a temporary directory without modifying checked-in files.
CI checks local generation; it does not fetch the other private repository
or claim automatic detection of later backend changes.

## Commands

- `pnpm check` validates Svelte/TypeScript with TypeScript 7 (`@typescript/native`).
  TypeScript 6 stays installed as `typescript` because `typescript-eslint` supports
  only versions below 6.1.
- `pnpm lint` checks style and common errors.
- `pnpm test` runs unit and Chromium component tests. On a fresh machine,
  first run `pnpm exec playwright install chromium`; CI installs Chromium
  and its Linux system dependencies with `--with-deps`.
- `pnpm test:e2e` builds the app and runs its navigation in Chromium, Firefox and
  mobile Chromium with controlled external-service fixtures. Install browsers with
  `pnpm exec playwright install chromium firefox` first. Use
  `pnpm test:e2e --project=chromium --project=mobile` for a Chromium-only run.
- `pnpm proto:check` validates the pinned Proto files and generated client.
- `pnpm proto:check:backend /path/to/UniSourceCFL` checks the snapshot against
  a backend checkout and verifies the generated client.
- `pnpm build` creates the Cloudflare Workers build.

## Repository migration

The application files were imported from `Dan1el-19/unisource-cloud` at commit
`fb043d0` onto the existing `chmura-blokserwis` history. Earlier commits and tags
remain available. The old Appwrite stable/beta deployment workflows and semantic
release workflow are replaced by the current frontend CI. Production continues
to use Workers Builds; GitHub Actions does not need Cloudflare or backend secrets.
See [migration checklist](docs/repository-migration.md) for the cutover checks.

## Active local checkout

Use `/Users/daniel/Projects/chmura-blokserwis` and the matching Codex project for
new frontend work. See the [environment cleanup report](docs/environment-cleanup.md)
for preserved legacy work and the remaining retirement gates. Historical
quotation code and OpenCloud evaluations are kept on their own branches and
are not part of the active frontend.
