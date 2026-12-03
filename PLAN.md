# Project Plan

This is the plan and decision record for ghpvc studio. It describes what is being built, the
product and engineering decisions already made, the verification bar, and the deployment path.
It is not a template; every item below is specific to this repository.

## 1. Objective

Build an independent, Vercel-free-tier-deployable clone/port of the komarev.com GitHub Profile
Views Counter badge service with a full multi-account generator.

The output badge must be byte-identical to komarev's PUGX/Poser SVG for the supported parameter
set. The original `https://komarev.com/ghpvc/?username=nashzhee404&color=00ffaa&style=flat-square`
must render as a flat-square `00ffaa` badge labelled `Profile views`, and the counter must start
honestly at the value stored by this deployment, not a fabricated 327.

The application must also provide what komarev does not have:

- a UI for multiple GitHub usernames/accounts (up to 12 in the app, up to 50 via API);
- live counts synced with real persisted data;
- per-badge `preview=1`, so rendering can be tested without incrementing;
- `Open` SVG, `Download SVG`, `Copy HTML`, `Copy Markdown`, `Copy URL`;
- a copyable batch embed for every added account;
- a shareable, reloadable URL carrying the current settings.

## 2. Hard constraints

- Vercel free tier (Node.js serverless, no background workers, no cron required).
- Counters must survive idle periods; nothing is stored only in server memory for production.
- No GitHub API token, no GitHub network calls, no client-side counting script.
- No external UI library, no runtime font fetch, no image CDN.
- TypeScript strict; no emoji; project-specific documentation.
- No fabricated counts, no seeded 327, no invented parity results.

## 3. Source of truth for parity

komarev is a PHP service backed by `antonkomarev/github-profile-views-counter` and PUGX/Poser.
Reference source and a captured copy of the generated SVGs were placed in `.ref/` during
development (gitignored). The relevant komarev behaviors reproduced here are:

- `label` defaults to `Profile views`; `label=` empty renders a value-only badge;
- `color` defaults to `blue`, accepts named colors and 3/6-digit hex, `#` optional, case-insensitive;
- `style` defaults to `flat`; unknown values fall back to `flat`, not an error;
- `base` is added to the stored count, defaults to `0`, must contain only digits, `base=` empty
  is an error, only applied when present;
- `abbreviated` uses PHP `boolval` semantics: any non-empty value other than `0` is true,
  including `false`; number format `K/M/B/T/Qa/Qi` with one decimal, otherwise comma grouping;
- `pixel` returns `<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>` with no newline;
- invalid parameters render a red `e05d44` error badge with HTTP 200, not a 4xx;
- text normalization matches Poser: `--+` -> `-`, `_` -> ` `, `__` -> `_`, in that order;
- XML escaping matches Poser for known entities and `&`, `<`, `>`, `"` handling;
- username is trimmed, must be 1-39 chars, alphanumeric plus single interior hyphens, and is
  lowercased before storage; a GitHub username may not begin or end with a hyphen;
- error messages match komarev wording (see `lib/badge/format.ts` and `Docs/API.md`);
- `Cache-Control: no-cache, no-store, must-revalidate, max-age=0`, `Content-Type: image/svg+xml`;
- a counting write happens only when `preview` is falsy AND the request is a GitHub Camo request
  (`User-Agent` begins with `github-camo`); `/api/views` increments explicitly;
- empty `username` redirects (`302`) to `/` instead of rendering an error.

## 4. Product decisions

| Area | Decision | Why |
|------|----------|-----|
| Framework | Next.js 15 App Router, React 19, TypeScript strict | Server components for page + client component for interaction; no extra runtime. |
| Styling | One `app/globals.css`, no framework | Precise, calm, accessible design; no dependency weight. |
| URL parity | `next.config.ts` rewrite `/ghpvc` -> `/api/badge` | komarev-compatible path while keeping the handler in one place. |
| Persistence | Upstash Redis REST first, else local JSON file, else in-memory | Works on Vercel serverless; no worker; no cron; no idle decay. |
| Env names | `UPSTASH_REDIS_REST_URL/TOKEN` or `KV_REST_API_URL/TOKEN` | Both Upstash and Vercel Marketplace provisioning styles. |
| Counter key | `ghpvc:views:v1:<lowercase-username>` | Stable namespacing; versioned for future migration. |
| Store selection | Once per process, shared on `globalThis` | Survives module re-evaluation in dev; one client per instance. |
| Failover | On store error, fall back to in-memory and report `memory`/non-persistent | Badge keeps rendering; UI warns; honesty about persistence. |
| Counting policy | Increment only for GitHub Camo non-preview requests, or explicit `/api/views` | Matches komarev; prevents self-preview/crawler inflation. |
| Preview | `preview=1` for every in-app image, download, open; never increments | Rendering the app can never move a counter. |
| Read-only reads | `/api/stats` never increments | Safe sync for a live dashboard. |
| Base count | `base` is render-time additive, not migration | komarev parity; doesn't mutate stored value. |
| Origin | `GHPVC_PUBLIC_URL` else `x-forwarded-*` + `host` | Correct absolute embeds on Vercel and custom domains. |
| Public URL shape | `/ghpvc` + params, no `preview`, no `v` | Real copied URL; cache busters stay local. |
| Alt text | `<label or Profile views> for <username>` | Screen-reader parity with intent. |
| Multi-account | Max 12 in UI; `MAX_USERS=50` on API | Keep UI snappy; API safe. |
| Label | Default `Profile views`; empty allowed; API no cap; UI `maxLength=32` | komarev parity + safe UI. |
| Font metrics | Embedded advance tables from DejaVu Sans + Verdana + Verdana Bold | Deterministic widths matching Poser; no runtime fonts. |
| Download | Fetch `preview=1`, blob, `ghpvc-<user>-<style>.svg` | Exact bytes, no increment. |
| Persistence is not a cron | No scheduled job | Redis holds data indefinitely; no keepalive needed. |

## 5. Architecture

```
app/page.tsx              server page: resolve origin + initial settings from search params
  app/layout.tsx          root layout, metadata, theme
  components/generator.tsx  client state, stats sync, URL sync, embeds, toasts
    components/badge-card.tsx per-account preview, counts, actions, SVG download
  app/globals.css         design system
  app/api/badge/route.ts  GET /api/badge (+ /ghpvc rewrite): validate -> store -> render SVG
  app/api/stats/route.ts  GET read-only counts
  app/api/views/route.ts  POST explicit increment

lib/badge/render.ts       exact SVG templates (flat, flat-square, plastic, for-the-badge, pixel)
lib/badge/measure.ts      advance-width measurement
lib/badge/format.ts       username rules, error text, number formatting, base parsing
lib/badge/colors.ts       named colors, presets, hex normalization
lib/badge/fonts/*.json    generated advance tables
lib/store.ts              CounterStore: upstash | file | memory + fallback
lib/settings.ts           URL <-> settings for the page
lib/url.ts                badge URL, HTML/Markdown embeds, escaping

scripts/verify-badge.ts   byte-parity harness against scripts/fixtures/*
scripts/build-font-metrics.mjs  regenerate font tables from Poser SVG fonts
```

Full detail in `Docs/ARCHITECTURE.md`. Endpoint contract in `Docs/API.md`. SVG geometry in
`Docs/BADGE-RENDERING.md`. Deployment in `Docs/DEPLOYMENT.md`. Operations in `Docs/OPERATIONS.md`.
Testing in `Docs/TESTING.md`. Design in `Docs/DESIGN.md`. Attribution in `Docs/ATTRIBUTION.md`.

## 6. Milestones

Status values are only `done` or `planned`. Nothing here is claimed done that was not run.

| Milestone | Status | Notes |
|-----------|--------|-------|
| M0 Reference capture | done | komarev source + sample SVGs read; parity cases recorded. |
| M1 Exact renderer | done | 7 byte-parity snapshots in `scripts/fixtures`; live `komarev.com` diffs. |
| M2 Persistence + API | done | Upstash/file/memory; `/ghpvc`, `/api/badge`, `/api/stats`, `/api/views`. |
| M3 Multi-account UI | done | chips, batch embeds, per-card actions, light/dark, zoom, URL sync. |
| M4 Rendering parity matrix | done | see `Docs/TESTING.md`; all cases match komarev. |
| M5 Hardening | done | username/color/base validation, XML escaping, no-store, failover, max counts. |
| M6 Docs + license | done | `PLAN.md`, `README.md`, `Docs/*`, `LICENSE`. |
| M7 Final verification | done | `typecheck`, `build`, `check:badge`, runtime smoke, byte diffs. |
| P1 Public-hosted verification | planned | Deploy to Vercel + Upstash and re-run the parity matrix against the production origin. |
| P2 Optional operational extras | planned | Rate limiting, export/restore tooling, tests on a live Vercel+Upstash pair in CI. |

## 7. Parity verification plan

1. `npm run check:badge` compares `renderBadge` output byte-for-byte with real komarev-captured
   SVGs in `scripts/fixtures` for all five styles, empty label, and custom label + `1.3K`.
2. `npm run typecheck` and `npm run build`.
3. Local runtime smoke on a built server: `preview=1` never changes `/api/stats`; `/ghpvc`
   without camo does not change counts; `github-camo` UA increments by one; `/api/views`
   increments by one; `/api/stats` reads back; persistent backend reported.
4. Live byte diff against `https://komarev.com/ghpvc/` on a throwaway username with `preview=1`
   locally and a fresh username remotely, using `base=327` so both render `327`, across:
   default; named color + `abbreviated`; `for-the-badge` custom label + `abbreviated`; invalid
   style; underscore label; empty label; uppercase hex; `abbreviated=false`; `abbreviated=0`;
   invalid username; 40-char username; `@username`; invalid color; empty color; invalid base;
   empty `base=`; `base=0327`; `base=+5`; `base=leading-zero`; quotes/`&`/`<` in label;
   `__`/`--` in label; entity in label; empty style; `label=Hello world`; accented label;
   `style=pixel`. All listed cases match byte-for-byte except `style=pixel` + invalid username,
   where komarev returns HTTP 500 with an empty body and this app returns a valid 1x1 SVG.
   `Docs/TESTING.md` lists the exact matrix.

## 8. Vercel free-tier deployment plan

1. Push the project; `npm install`; build command `npm run build`, output auto-detected.
2. Create Upstash Redis (free tier) and connect it to the Vercel project (Marketplace) or add
   `UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN`. Vercel-style `KV_REST_API_URL` +
   `KV_REST_API_TOKEN` are also accepted.
3. Optionally set `GHPVC_PUBLIC_URL` to the canonical origin (`https://profile.example.com`).
4. Confirm production `/api/stats?username=<name>` returns `status.backend === "upstash"` and
   `persistent === true`.
5. No `vercel.json`, no cron, no kept-alive pings, no GitHub secret.

Without Upstash on Vercel, the app still renders badges but uses per-instance memory and warns;
counts do not survive cold starts. Full steps in `Docs/DEPLOYMENT.md`.

## 9. Risks and mitigations

| Risk | Impact | Mitigation |
|------|--------|------------|
| No Redis in production | counts reset on cold start | `persistent` flag + UI warning; docs require Upstash. |
| Upstash transient failure | increment/read error | in-memory fallback + `degraded`, badge still renders `Counter unavailable`. |
| GitHub image caching | counts lag / undercount direct views | documented; `Cache-Control: no-store`; `v` cache buster in-app. |
| Camo UA gating | spoofable UA | counts are soft metrics, not security. |
| Public `/api/views` | inflation | validated; max 50; documented; `base` not a hack. |
| Font parity | width drift vs Poser | embedded metrics + byte-parity fixtures; no runtime fonts. |
| Special-character XML | injection/invalid SVG | strict escaping; FTB made robust where komarev 500s. |
| Vercel free-tier limits | cold starts / quota | `force-dynamic`, no background jobs; free Upstash tier is sufficient. |
| Origin misdetection | broken copied URLs | `GHPVC_PUBLIC_URL`. |

## 10. Acceptance checklist

- [x] Byte-identical SVG for flat, flat-square, plastic, for-the-badge, pixel.
- [x] komarev parameter semantics incl. empty label, invalid style, `base`, `abbreviated`, colors.
- [x] komarev error wording; error badge red; HTTP 200.
- [x] `preview=1` never increments; `/api/stats` read-only; `/api/views` increments.
- [x] GitHub Camo gating for badge-view counting; no self-inflation from previews/opens/downloads.
- [x] Counts persist across restarts with Upstash; local JSON in dev; memory fallback + warning.
- [x] Multi-account UI; per-card copy/download/open; batch HTML/Markdown/URL; keyboard tabs.
- [x] Shareable URL; defaults `nashzhee404`, `00ffaa`, `flat-square`; example matches komarev string.
- [x] Responsive, keyboard-accessible, reduced-motion, no emoji, no client-side counting.
- [x] `typecheck`, `build`, `check:badge` pass.
- [x] `PLAN.md`, `README.md`, `Docs/`, `LICENSE`; all Markdown project-specific.
