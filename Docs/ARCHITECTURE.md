# Architecture

ghpvc studio is a small Next.js application. The badge path is deliberately serverless and
stateless except for a counter; the app owns no GitHub data and no client-side counting.

## System context

- **Visitor**: opens the app; copies embeds.
- **GitHub Camo**: GitHub's image proxy fetches `/ghpvc...` from profile READMEs; its request is
  what increments a count (matching komarev). GitHub caches images, so fetches are not 1:1 with
  human views.
- **App**: Next.js server + one client component. No other backends.
- **Storage**: Upstash Redis REST, or local JSON file, or process memory. See `OPERATIONS.md`.
- **komarev compatibility**: path `/ghpvc`, params, SVG output, error wording, counting rule.

No GitHub API, no webhooks, no background workers, no cron.

## Request flow

### Page

1. `app/page.tsx` resolves origin (`GHPVC_PUBLIC_URL` or `x-forwarded-proto` + `x-forwarded-host`
   or `host`; `http` for `localhost`, `https` otherwise).
2. `settingsFromSearchParams` builds `GeneratorSettings` from `?usernames`/`?username`, `?color`,
   `?style`, `?label`, `?base`, `?abbreviated`, defaults `nashzhee404`, `00ffaa`, `flat-square`,
   `Profile views`, base empty, abbreviated false; caps 12 usernames; filters invalid usernames;
   `label=` preserved as empty.
3. Renders `app/layout.tsx` shell + `components/generator.tsx`.

### Live counts + preview

`components/generator.tsx` (client):

1. Computes `validUsernames`; `usernamesKey`.
2. `useEffect` on `[usernamesKey, refreshKey]`:
   - skip when tab hidden;
   - `fetch('/api/stats?usernames=...', { cache: 'no-store' })` with `AbortController`;
   - store `counts`, `storeStatus`, `lastSynced`, `statsState` (`idle|loading|ready|error`);
   - `setTimeout(loadStats, 180)`, `setInterval(loadStats, 30000)`;
   - on any count change or first sync, bump `imageVersion`.
3. Preview `<img>` src = `previewBadgeUrl(..., imageVersion)` =
   `/ghpvc?...&preview=1&v=N`, plus local `retry`. `preview=1` guarantees no increment.
4. URL sync `useEffect` (450 ms debounce) writes `window.history.replaceState`:
   `usernames`, `color`, `style`, `label` (when not default), `base` (when >0), `abbreviated`.
5. `Test +1` -> `POST /api/views { username }`; updates counts + bumps `imageVersion`.
6. `Refresh` bumps `refreshKey`.
7. Embeds built from `publicBadgeUrl(origin, ...)` (no `preview`, no `v`); `htmlEmbed`,
   `markdownEmbed`. Batch joins with `\n`.
8. `BadgeCard` downloads by `fetch(previewUrl)`, `Blob`, `URL.createObjectURL`, `<a download>`;
   `Open` uses `previewUrl`. See `API.md`, `DESIGN.md`.

### Badge request

`GET /api/badge` (and `/ghpvc` rewrite -> same handler). `app/api/badge/route.ts`:

```
empty username (after trim) -> 302 redirect /
style = valid? else 'flat'
label = params.get('label') ?? 'Profile views'        // empty label allowed; no cap
colorParam = params.get('color') ?? 'blue'
abbreviated = param != null && param != '' && param != '0'   // PHP boolval-like
preview     = param != null && param != '' && param != '0'
try:
  username trimmed; usernameError(...) -> red error SVG     // no counting
  normalizeColor(colorParam) -> red error SVG 'Color not valid X' // no counting
  if base != null: base==='' -> red 'The base count must only contain digits';
                   parseBase -> red error; no counting
  store = getCounterStore()
  counting = !preview && userAgent.startsWith('github-camo')
  stored = counting ? await store.increment(username) : await store.get(username)
  count = stored + base
  style==='pixel' -> renderPixel()                            // counting already happened
  message = formatCount(count, abbreviated)
  renderBadge(...)
catch -> red error SVG 'Counter unavailable'
```

Response headers on every SVG: `Content-Type: image/svg+xml; charset=utf-8`,
`Cache-Control: no-cache, no-store, must-revalidate, max-age=0`, `X-Content-Type-Options: nosniff`,
`Content-Disposition: inline`. Status `200` (errors render as SVG, not 4xx). `dynamic=force-dynamic`,
`runtime=nodejs`.

### Stats

`GET /api/stats` read-only; `GET /api/views` does not exist (only `POST /api/views`).
See `API.md`.

## Module map

| Path | Responsibility |
|------|----------------|
| `app/page.tsx` | server page; origin; initial settings; shell/nav/footer; `nashzhee404` example link. |
| `app/layout.tsx` | root layout; metadata; viewport; `globals.css`. |
| `app/globals.css` | entire design system; no framework. |
| `components/generator.tsx` | client state; accounts; validation; color; settings; stats sync; URL sync; embeds; toasts. |
| `components/badge-card.tsx` | per-account preview; count label; `Test +1`; copy; download; open; remove. |
| `components/icons.tsx` | inline SVG icons. |
| `app/api/badge/route.ts` | badge endpoint + rewrite target; validation; counting; rendering; `Counter unavailable`. |
| `app/api/stats/route.ts` | read-only counts; `MAX_USERS=50`; `invalid`. |
| `app/api/views/route.ts` | explicit increment; `MAX_USERS=50`; validation; `Promise.all`. |
| `lib/badge/render.ts` | `BADGE_STYLES`; `renderBadge`; `renderPixel`; `renderErrorBadge`; `isBadgeStyle`. |
| `lib/badge/measure.ts` | `standardBoxWidth`; `forTheBadgeBoxWidth`; advance sums. |
| `lib/badge/format.ts` | username; `usernameError`; `normalizeUsername`; `isValidUsername`; `formatCount`; `phpRound`; `round1`; `parseBase`. |
| `lib/badge/colors.ts` | `NAMED_COLORS`; `COLOR_PRESETS`; `normalizeColor`. |
| `lib/badge/fonts/*.json` | generated `unitsPerEm`, `defaultAdvance`, `missingAdvance`, `em`, `glyphs`. |
| `lib/store.ts` | `CounterStore`; `upstash|file|memory`; `degraded`; `KEY_PREFIX`; `GHPVC_DATA_FILE`; env precedence; timeout. |
| `lib/settings.ts` | page `GeneratorSettings`; `settingsFromSearchParams`; `MAX_ACCOUNTS` (UI 12). |
| `lib/url.ts` | `DEFAULT_LABEL`; `badgeQueryString`; `publicBadgeUrl`; `previewBadgeUrl`; `htmlEmbed`; `markdownEmbed`. |
| `next.config.ts` | `poweredByHeader:false`; `/ghpvc -> /api/badge`. |
| `scripts/verify-badge.ts` | parity harness; `scripts/fixtures/*`. |
| `scripts/build-font-metrics.mjs` | regenerate font JSON from Poser SVG fonts. |

## Rendering pipeline

`renderBadge({ label, message, color, style })`:

1. `style === 'pixel'` -> `renderPixel()` (no label/message/color).
2. `style === 'for-the-badge'` -> `renderForTheBadge(rawLabel, rawMessage, color)`.
3. Otherwise `label = prepareText(label)`, `message = prepareText(message)`; `prepareText` =
   `escapeText(poserText(...))`.
4. `poserText`: `/--+/g -> '-'`, `__ -> \0`, `_ -> ' '`, `\0 -> '_'`. Applied before escaping;
   for FTB applied then `.toUpperCase()`.
5. `escapeText` (non-FTB): `&` -> `&amp;` unless already a valid entity; `<` `&lt;`; `>` `&gt;`.
   `"` is not escaped in text. FTB uses raw escaping (`escapeRawText`) + `escapeRawAttribute`.
6. Width: `standardBoxWidth` = `round((sum(advance)/unitsPerEm*11 + 10)*10)/10`;
   FTB = `forTheBadgeWidth(uppercaseRaw) + 20`, letterSpacing 0.1, font-size 10; unknown glyphs
   skipped for FTB, `missingAdvance` for standard.
7. Exact templates emitted (see `BADGE-RENDERING.md`); non-pixel outputs end with `\n`; pixel
   exactly `<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>`.

`renderErrorBadge(label, message, style)` = `renderBadge({..., color: 'e05d44', style})`.

## Persistence pipeline

`getCounterStore()` singleton. `CounterStore`:

- `primary`: `upstash` | `file` | `memory`.
- `increment`: `INCR key` (atomic); local JSON read-modify-write + atomic temp+rename + ordered
  write queue; memory `Map`.
- `get`: `GET key` / `MGET`.
- `getMany`.
- `degraded`: on any `primary` error, `degrade()` + `memory` fallback; reset on next success;
  `status()` returns `memory`/`persistent:false` when degraded.
- `KEY_PREFIX = 'ghpvc:views:v1:'`; key `ghpvc:views:v1:<lowercase-username>`; username already
  lowercased by route.
- Upstash `POST <url>` body `["INCR",key]` / `["GET",key]` / `["MGET",...]`, `Bearer`, `no-store`,
  `AbortSignal.timeout(3000)`, throw on non-ok or `error`.
- File: `GHPVC_DATA_FILE` else `<cwd>/.data/views.json`; only when not `VERCEL`.
- Memory: used when Vercel + no Redis; not persistent.

See `OPERATIONS.md`.

## State management (UI)

- No global store, no persistence to `localStorage`, no client counting. Counts come from
  `/api/stats`. `countsRef` mirrors `counts`.
- `imageVersion` + `retry` are cache busters, not counts.
- `pendingUser` disables `Test +1`.
- `copiedKey` per-copy; `toast` in `toast-region`; `copyTimer`/`toastTimer`.
- `previewTheme`, `zoom`, `embedTab`, `statsState`, `storeStatus`, `lastSynced` are UI-only.
- Initial settings are server-rendered once, then URL-synced client-side.

## Failure behavior

- Empty username -> 302 `/`.
- Invalid username -> red SVG `USERNAME_ERROR` / `Expected a value to contain at most 39
  characters. Got: "..."`, no counting.
- Invalid color -> red SVG `Color not valid X`, no counting.
- Invalid/empty `base` -> red SVG `The base count must only contain digits`, no counting.
- `base` too large -> red SVG `The maximum number of views has been reached`.
- Unknown `style` -> `flat`, no error.
- Store error on counting read/write -> in-memory fallback; on total throw -> `Counter
  unavailable` red SVG, HTTP 200.
- `/api/stats` store error -> `ok:false`, 500; `invalid` list returned.
- `/api/views` invalid -> 400; too many -> 400; store error -> 500.
- `pixel` still counts when camo + not preview; output stays 1x1.

## Security boundaries

- Upstash token server-side only; no `NEXT_PUBLIC_*`; no secrets in docs or output.
- Username validated before storage/key use.
- SVG text + attribute escaping; `nosniff`; `image/svg+xml`; no inline scripts in SVG.
- No HTML injection in embeds (`escapeAttribute`); Markdown alt escapes `\`, `[`, `]`.
- `/api/views` public by design; validated; capped; documented.
- No user HTML rendered in React beyond escaped text; embeds are strings.
- No GitHub API, no remote fonts, no runtime asset fetch.
- No `X-Content-Type-Options` gaps; no caching of counts.

## Invariants

1. `preview=1` (or any truthy preview) never increments.
2. `/api/stats` never increments.
3. Only `github-camo` + not preview + no username/color/base error increments a view.
4. `/api/views` always increments.
5. Counters are keyed by lowercase validated username.
6. `base` never mutates stored value.
7. Rendering is pure; `renderBadge` has no IO.
8. Stored counts are integers >= 0.
