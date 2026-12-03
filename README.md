# Profile Views Counter

Self-hosted GitHub profile views badge service. Render byte-compatible SVGs, keep a persistent
per-account counter, and generate embeds for one or many GitHub usernames from a single page.

This project is an independent implementation. It is not affiliated with GitHub, with komarev,
or with PUGX/Poser. Badge output is validated byte-for-byte against komarev and the Poser
renderer; see `Docs/ATTRIBUTION.md`. The application ships no GitHub API usage and no GitHub
token.

See also `PLAN.md` for the full plan and decision record, and `Docs/README.md` for the
documentation index.

## Badges

![Version](https://img.shields.io/badge/version-1.0.0-blue)
![Next.js](https://img.shields.io/badge/Next.js-15.5.29-black)
![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178c6)
![Platform](https://img.shields.io/badge/platform-Vercel%20%7C%20Node.js-lightgrey)
![License](https://img.shields.io/badge/license-MIT-green)

## Description

Profile Views Counter renders the GitHub profile views badge you already know
(`?username=...&color=00ffaa&style=flat-square`) from your own storage, and adds a calm
single-page generator. Every GitHub image-proxy fetch adds one view; rendering previews, opening
SVGs, downloading SVGs, reading stats, and copying embeds never increment. Counters persist in
Upstash Redis and do not reset when no one visits. The SVG output for flat, flat-square,
plastic, for-the-badge, and pixel styles is byte-identical to komarev/PUGX-Poser for supported
parameters, so existing README embeds can move over by changing only the origin.

## Features

- **Exact badge rendering**: flat, flat-square, plastic, for-the-badge, and 1x1 pixel SVGs with
  embedded font metrics; no runtime fonts, no external services.
- **komarev-compatible URLs**: `/ghpvc`, `username`, `label`, `color`, `style`, `base`,
  `abbreviated`; named + hex colors; `label=` empty value-only badges; invalid style falls back
  to flat; red error badges with exact wording.
- **Persistent counters**: Upstash Redis REST (`UPSTASH_*` or Vercel `KV_*`); local JSON file in
  development; in-memory fallback with an honest `persistent: false`; no cron, no idle decay.
- **Correct counting**: only GitHub Camo non-preview requests and explicit `POST /api/views`
  write; `preview=1`, `/api/stats`, opens, and downloads are read-only.
- **Multi-account**: up to 12 usernames in the app; paste comma/space separated lists or GitHub
  URLs; per-account counters; `base` per badge.
- **Live sync**: `/api/stats`, 30s polling, manual refresh, `Test +1`, count shows stored +
  base, sync timestamp, storage backend shown, error state.
- **Embeds**: per-badge `Copy HTML`, `Copy Markdown`, `Copy URL`, `Download SVG`, `Open SVG`;
  batch `HTML` / `Markdown` / `URL` for every added account; shareable settings URL.
- **Generator**: all five styles, 12 color presets + custom 3/6-digit hex + native picker,
  `label`, `base`, `abbreviated`, light/dark preview, 1x/2x zoom, pixel mode note.
- **Accessible**: keyboard-operable controls, visible focus, ARIA labels, `role="tablist"` +
  arrow keys, `role="alert"`, `aria-live`, skip link, reduced-motion, no emoji.
- **Quality**: TypeScript strict, single CSS, no UI library, `no-cache`, `nosniff`,
  username validation, XML escaping, `force-dynamic`.

## Tech Stack

- **Runtime**: Node.js >= 20.9, Next.js 15.5.29 (App Router, `nodejs` serverless runtime,
  `force-dynamic`).
- **UI**: React 19.1.10, TypeScript 5.9.3, plain CSS (`app/globals.css`), no UI framework.
- **Rendering**: hand-built SVG; embedded advance metrics for DejaVu Sans, Verdana, Verdana Bold.
- **Storage**: Upstash Redis REST (or Vercel KV-compatible env), Node filesystem JSON fallback,
  in-memory fallback.
- **Fetching**: Next.js `fetch` to Upstash REST; browser `fetch` to own APIs; no external CDN.
- **Tooling**: `tsx` + `scripts/verify-badge.ts`, `scripts/build-font-metrics.mjs`, npm scripts.
- **Hosting**: Vercel free tier target; nothing else required.
- **License**: MIT.

## Requirements

- Node.js >= 20.9.0 and npm.
- `npm install`.
- For persistent production counters: an Upstash Redis database. A free-tier Upstash database
  is sufficient; no GitHub token, no Vercel Pro, no cron.
- Optional: `GHPVC_PUBLIC_URL` for canonical absolute embeds.
- Local development needs no external service; a JSON file at `.data/views.json` is used.
- macOS / Linux / Windows supported for development; Vercel builds on Linux.

## Getting Started

```bash
git clone <your-repo-url> ghpvc-studio
cd ghpvc-studio
npm install
cp .env.example .env.local
npm run dev
```

Open `http://localhost:3000`. Add a GitHub username, pick a style/color/label, and copy the
embed. Locally, counts persist in `.data/views.json` (gitignored); no Redis is required to run
the app. `.data/` is gitignored; local counts persist in `.data/views.json`, and anything else
there is disposable.

To use Redis locally, fill in `.env.local` (gitignored; `.env` and `.env.*` except `.env.example`
are too; `.env.example` ships empty placeholders):

```bash
UPSTASH_REDIS_REST_URL=https://your-database.upstash.io
UPSTASH_REDIS_REST_TOKEN=your-server-side-token
```

Production build and start:

```bash
npm run build
npm run start
```

Required scripts:

```bash
npm run typecheck      # tsc --noEmit
npm run build          # next build
npm run check:badge    # byte-parity snapshots
```

## Usage

### In a GitHub profile README

Paste the generated embed. Replace `https://your-deployment.vercel.app` with your origin:

```html
<img src="https://your-deployment.vercel.app/ghpvc?username=nashzhee404&color=00ffaa&style=flat-square" alt="Profile views for nashzhee404" />
```

Markdown:

```markdown
![Profile views for nashzhee404](https://your-deployment.vercel.app/ghpvc?username=nashzhee404&color=00ffaa&style=flat-square)
```

Raw SVG URL (fetching it as a real badge request increments; use `preview=1` to not count):

```text
https://your-deployment.vercel.app/ghpvc?username=nashzhee404&color=00ffaa&style=flat-square
```

### In the app

- **Add accounts**: type `octocat`, `@octocat`, paste `github.com/octocat`, or a comma/space
  list; press Enter, comma, space, or `Add`. Backspace removes the last chip. Max 12.
- **Style**: flat / flat-square / plastic / for-the-badge / pixel.
- **Color**: 12 presets, custom `#RGB`/`#RRGGBB`, named colors, native picker; accent follows
  the badge color.
- **Label**: default `Profile views`; clear it for a value-only badge; max 32 in UI.
- **Base number**: added to the stored count; digits only.
- **Abbreviate counts**: `12.3K` instead of `12,345`.
- **Live preview**: every change renders; light/dark surface; 1x/2x zoom; preview never counts.
- **Sync**: `Refresh`, 30s polling, `Test +1` (adds one real view); `Synced HH:MM`; storage
  backend shown; `preview=1` shown in footer.
- **Copy / export**: per badge `Copy HTML`, `Markdown`, `URL`, `SVG`, `Open`; batch `Copy`
  under `HTML`/`Markdown`/`URL` tabs with arrow-key navigation.
- **Share**: settings are written to the page URL (`?usernames=...&color=...`); shareable.
- **Open an account**: links to `https://github.com/<username>`.

Screenshots (local rendering, no external images):

![Profile Views Counter on desktop](Docs/assets/generator-desktop.png)

![Profile Views Counter on mobile](Docs/assets/generator-mobile.png)

### API summary

`Docs/API.md` has the full contract.

```bash
curl 'https://your-deployment.vercel.app/ghpvc?username=octocat&style=flat&color=blue&base=327'
curl 'https://your-deployment.vercel.app/ghpvc?username=octocat&style=for-the-badge&label=Visitors&abbreviated=true&preview=1'
curl 'https://your-deployment.vercel.app/api/stats?usernames=octocat,nashzhee404'
curl -X POST -H 'Content-Type: application/json' \
  -d '{"username":"octocat"}' \
  'https://your-deployment.vercel.app/api/views'
```

### Counting semantics

- A counting write happens only when `preview` is falsy AND `User-Agent` begins with
  `github-camo`. Direct opens, bots, and dashboards are read-only. (komarev parity.)
- `/api/stats` is read-only; `/api/views` is an explicit write.
- `preview=1`, `v`, and `retry` never reach the counter.
- `base` is added at render time; it does not change stored data. Migrating from komarev with
  `base=<old-count>` keeps the displayed number while your new counter starts at 0.
- Counts are soft metrics; GitHub caches images and Camo UA is not proof of a unique human view.

## Configuration

| Variable | Required | Purpose | Default |
|----------|----------|---------|---------|
| `UPSTASH_REDIS_REST_URL` | Yes in production | Upstash Redis REST base URL | none |
| `UPSTASH_REDIS_REST_TOKEN` | Yes in production | Server-only token; sent as `Authorization: Bearer`; never exposed to the browser | none |
| `KV_REST_API_URL` | Alternative to `UPSTASH_REDIS_REST_URL` | Vercel KV/Upstash-provisioned URL; used if `UPSTASH_REDIS_REST_URL` unset | none |
| `KV_REST_API_TOKEN` | Alternative to `UPSTASH_REDIS_REST_TOKEN` | Vercel KV token; used if `UPSTASH_REDIS_REST_TOKEN` unset | none |
| `GHPVC_PUBLIC_URL` | No | Canonical absolute origin for copied embeds, e.g. `https://profile.example.com`; overrides header inference | inferred from `x-forwarded-proto` + `x-forwarded-host`/`host`; `http://localhost:*` for localhost |
| `GHPVC_DATA_FILE` | No | Local JSON counter file path for non-Vercel runs without Redis | `.data/views.json` under cwd |
| `VERCEL` | Set by Vercel | If set and no Redis creds, use memory instead of filesystem | platform-set; do not set manually |
| `NODE_ENV` | Set by tooling | Standard Next.js; not read by app logic | platform-set |

Precedence: `UPSTASH_*` then `KV_*`. Redis key prefix `ghpvc:views:v1:`. Timeout on Upstash
calls is 3000 ms. The store is chosen once per process. See `Docs/OPERATIONS.md`.

No application-level feature flags exist. Badge/style/label/color/base/abbreviated settings are
per-request query params, not env.

## Deployment

Target is Vercel free tier; see `Docs/DEPLOYMENT.md` for full steps.

1. Push to GitHub/GitLab/Bitbucket; import into Vercel. Build `npm run build`; no `vercel.json`
   needed; `/ghpvc` rewrite ships in `next.config.ts`.
2. Create Upstash Redis (free tier) and connect it (Vercel Marketplace) so `KV_REST_API_URL` +
   `KV_REST_API_TOKEN` are injected, or add `UPSTASH_REDIS_REST_URL` +
   `UPSTASH_REDIS_REST_TOKEN` manually. Server-only; never `NEXT_PUBLIC_*`.
3. Optional `GHPVC_PUBLIC_URL=https://your-production-domain`.
4. Deploy; verify `GET /api/stats?username=<name>` returns `status.backend: "upstash"` and
   `status.persistent: true`, and a `preview=1` badge + copied `/ghpvc` embed render.
5. No cron, no keepalive, no background function, no GitHub secret. Redis persists when nobody
   visits. Vercel's serverless filesystem is not used for counters on Vercel.
6. Free-tier limits: Vercel free has monthly invocation/bandwidth quotas; Upstash free has
   command/storage quotas. Typical GitHub-profile traffic fits; verify current plan limits on
   the provider. Heavy public use can exceed free quotas. The app surfaces `memory`/
   `persistent: false` if Redis is unreachable; it does not silently claim persistence.
7. Without Upstash on Vercel, badges still render but counts use per-instance memory and reset
   on cold start; the UI shows a temporary-storage note. Local JSON is not persistent on Vercel.

## License

MIT. See `LICENSE`. Copyright (c) 2026 ghpvc studio contributors.

Badge SVG output is compatible with komarev/PUGX-Poser; komarev is (c) Anton Komarev, PUGX
Poser is (c) PUGX, both MIT. Typeface metrics are derived from DejaVu Sans (Bitstream Vera) and
Verdana (Microsoft); only advance-width tables are included, not font software. Full notice in
`Docs/ATTRIBUTION.md`.
