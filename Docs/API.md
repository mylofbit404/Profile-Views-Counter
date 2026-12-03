# API

All endpoints are served by the Next.js Node runtime, `force-dynamic`, no-store. There is no
GitHub API call and no separate backend. `/` is the generator UI; everything else below.

## `GET /`

Server-rendered page. Recognized query params initialize the generator and are then synced:

| Param | Notes |
|-------|-------|
| `usernames` | comma-separated list; max 12; invalid dropped. |
| `username` | alias for a single username; `usernames` wins if both. |
| `color` | named/hex; invalid -> default `00ffaa`. |
| `style` | valid style; invalid -> `flat-square`. |
| `label` | default `Profile views`; `label=` -> empty; `maxLength=32` in UI. |
| `base` | digits; invalid/empty -> `""`. |
| `abbreviated` | `1/true/yes/on` (case-insensitive) -> true. |

Example: `/?usernames=octocat,nashzhee404&color=00ffaa&style=flat-square&label=Profile+views`.

The page origin is `GHPVC_PUBLIC_URL` or `x-forwarded-proto` + `x-forwarded-host`/`host`.

## `GET /ghpvc` and `GET /api/badge`

komarev-compatible badge. `/ghpvc` rewrites to `/api/badge`. Both accept identical params. All
in-app previews, downloads, and opens use `preview=1`.

### Parameters

| Param | Type | Default | Behavior |
|-------|------|---------|----------|
| `username` | string | required | Trimmed; empty after trim -> `302` to `/`. Lowercased for storage. 1-39 chars; alphanumeric; single interior hyphens; cannot start/end with hyphen. GitHub usernames. Invalid -> error badge. `@` prefix not stripped. |
| `label` | string | `Profile views` | `params.get('label') ?? 'Profile views'`. **`label=` empty renders a value-only badge.** Not trimmed; no server cap. UI caps 32. `preview=` unaffected. Text normalized/escaped (see `BADGE-RENDERING.md`). |
| `color` | string | `blue` | `params.get('color') ?? 'blue'`. `#` optional. 3-digit expanded. 6-digit hex. Case-insensitive. Named list below. Invalid -> error `Color not valid <value>`. `color=` -> `Color not valid `. |
| `style` | enum | `flat` | `flat`, `flat-square`, `plastic`, `for-the-badge`, `pixel`. Unknown/empty -> `flat`, no error. `style=` -> flat. |
| `base` | digits | `0` | Only applied when present. Empty `base=` -> error. Only `/^\d+$/`. Leading zeros okay. `base=0` same as absent. Large > `Number.MAX_SAFE_INTEGER` -> `The maximum number of views has been reached`. Added at render time; not stored. |
| `abbreviated` | bool | `false` | Any non-empty value other than `0` is **true**, including `false`, `no`, `off`, `00`. `""`/absent/`0` -> false. komarev PHP `boolval` parity. |
| `preview` | bool | `false` | Same truthiness. `preview=1` (and `true`, etc.) -> read-only. `preview=false` (non-empty) -> read-only too. Prevents increment. |
| `v`, `retry`, other | ignored | | Cache busters; not read. |

Unknown params ignored.

### Named colors

`brightgreen 44cc11`, `green 97ca00`, `yellowgreen a4a61d`, `yellow dfb317`, `orange fe7d37`,
`red e05d44`, `blue 007ec6`, `lightgray 9f9f9f`, `lightgrey 9f9f9f`, `gray 555555`, `grey 555555`,
`blueviolet 8a2be2`, `success 97ca00`, `important fe7d37`, `critical e05d44`, `informational
007ec6`, `inactive 9f9f9f`. Case-sensitive lookup, then hex. `red` == `e05d44`. UI also offers
`ff69b4`, `00ffaa`, etc. as hex.

### Styles

| Style | Size | Shape |
|-------|------|-------|
| `flat` | `W x 20` | rounded `rx=3`, shadow, gradient |
| `flat-square` | `W x 20` | `rx=0` |
| `plastic` | `W x 18` | `rx=4`, smooth gradient |
| `for-the-badge` | `W x 28` | uppercase, `title`/`aria-label`, letter-spacing |
| `pixel` | `1 x 1` | `<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>`, no newline; label/message/color ignored in output; still counts; no trailing `\n`. |

### Response

- `Content-Type: image/svg+xml; charset=utf-8`
- `Cache-Control: no-cache, no-store, must-revalidate, max-age=0`
- `X-Content-Type-Options: nosniff`
- `Content-Disposition: inline`
- Body: SVG. Non-pixel outputs end with `\n`. **HTTP 200 always** for validation/store errors.
- Empty username -> `302 Location: /`.

Examples:

```bash
curl 'https://YOUR_ORIGIN/ghpvc?username=octocat&color=00ffaa&style=flat-square'
# <svg xmlns="http://www.w3.org/2000/svg" width="110.2" height="20"> ...Profile views 0... </svg>

curl 'https://YOUR_ORIGIN/ghpvc?username=octocat&label=Visitors&style=for-the-badge&base=327&abbreviated=true&preview=1'
# width 157.45458984375 ... PROFILE VIEWS... VISITORS... 327...

curl 'https://YOUR_ORIGIN/ghpvc?username=octocat&style=pixel'
# <svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>
```

### Counting semantics

A view is added only when **all** are true:

1. `username` valid;
2. no `base`/color/style error;
3. `preview` falsy (absent, `""`, or `"0"`);
4. request `User-Agent` begins with `github-camo` (case-sensitive), matching komarev.

Otherwise read-only. `style=pixel` still counts when (1-4). `preview=1` (`/api/stats` too) never
counts. In-app `preview=1&v=N&retry=N` images, `Open`, `Download`, `Copy URL` output do not
increment; `Copy URL` output increments when GitHub fetches it via Camo; `Test +1` uses
`POST /api/views` instead.

GitHub Camo caches; counts are soft, not unique-view analytics.

### Error badges

`renderErrorBadge(label, message, style)`: color `e05d44`, HTTP 200, same style, message escaped.
Exact strings:

- **empty username**: `302 /` (not error badge).
- **invalid username**:
  `Username may only contain alphanumeric characters or single hyphens, and cannot begin or end with a hyphen.`
- **username > 39 chars**:
  `Expected a value to contain at most 39 characters. Got: "<trimmed-value>"` (trimmed; output
  XML-escaped).
- **invalid color**: `Color not valid <colorParam>`
- **`base=` empty**: `The base count must only contain digits`
- **non-digit `base`** (`abc`, `-5`, `+5`, `1.5`, `0x`, `Infinity`, ` `, `,`): `The base count
  must only contain digits`
- **`base` too large** (not safe integer): `The maximum number of views has been reached`
- **store total failure**: `Counter unavailable`
- **style `pixel` + error**: `renderPixel()` 1x1 (this app; komarev returns HTTP 500 empty).
- `unknown style`: not an error.

Username checks run before color/base; username length check before pattern; `Got:` uses trimmed
value, then XML escaping.

## `GET /api/stats`

Read-only. Never increments.

| Param | Notes |
|-------|-------|
| `usernames` | comma list; merged with `username`; normalized; dedup; invalid separated into `invalid`. |
| `username` | single. |

- `MAX_USERS = 50` -> `400 { ok:false, error }`.
- none -> `ok:true, users:[], status:{backend:'memory',persistent:false}`.
- `Cache-Control: no-store`.
- `normalizeUsername`: trim, strip leading `@`, lowercase. (Unlike badge `GET`, `@` here is
  accepted; invalid separated into `invalid`.)

Response `200`:

```json
{
  "ok": true,
  "status": { "backend": "upstash", "persistent": true },
  "users": [{ "username": "octocat", "count": 0 }],
  "invalid": []
}
```

`backend`: `upstash` | `file` | `memory`. `persistent`: `backend !== 'memory'`. If `degraded`,
`memory`/`false`. `count` = stored integer; `base` NOT included. On store error `500
{ ok:false, error:'Counts are temporarily unavailable.' }`. `invalid` usernames are not queried
but request still `ok`. (UI caps 12.)

## `POST /api/views`

Explicit write. No `GET`. `Content-Type: application/json`. No store keepalive needed.

Body:

```json
{ "username": "octocat" }
```
or
```json
{ "usernames": ["octocat", "nashzhee404"] }
```
Both keys merge. Non-strings ignored; leading `@` stripped by `normalizeUsername`; URLs not
stripped; normalized+validated; dedup.

- `MAX_USERS = 50` -> `400`.
- none -> `400 At least one username is required.`
- invalid JSON -> `400 Expected a JSON body.`
- any invalid username -> `400 { ok:false, error:'One or more usernames are not valid.', invalid:[...] }`
- increments are atomic (`INCR`); `Promise.all`; order not guaranteed in response.
- `Cache-Control: no-store`.

Response `200`:

```json
{ "ok": true, "status": { "backend": "upstash", "persistent": true }, "users": [{ "username": "octocat", "count": 327 }] }
```

On store error `500 { ok:false, error:'The counter could not be updated.' }`. On Redis
transient failure, `store.increment` falls back to memory; `status` reports `memory`.
This is the app's own test/`Test +1`; it is not GitHub Camo.

## Caching & headers

Badge + stats + views all `no-store`. The only `302` is empty username. The UI adds `v`/`retry`
to force image reloads; server ignores. `poweredByHeader:false`. No ETag generation (Next may
not add for dynamic). `Cache-Control` tells GitHub Camo not to cache; GitHub may still cache
independently.

## komarev compatibility notes

- Path `/ghpvc`, not `/api`. `/api/badge` is the internal route.
- Default `label`, `color`, `style`, `base`, `abbreviated` match komarev.
- Invalid style silently `flat`; invalid param renders red badge not 4xx.
- Empty `label=` preserved. Empty `username` redirects `/` instead of komarev repo URL.
- Counting matches komarev `github-camo` + not-app-increment rule; **this app also treats
  `preview=1` as read-only** and `/api/views` as explicit; it does not require `github-camo`
  for `/api/views`.
- `base` parse + `formatNumber` match komarev; comma grouping + abbreviations match PHP `round`.
- `Content-Type`, `Cache-Control`, `nosniff`, `inline` match; komarev doesn't emit `nosniff`
  but it doesn't change bytes.
- Not implemented (out of scope, not komarev ghpvc): `labelColor`, `logo`, `logoColor`, PNG,
  `social`, `format`; GitHub Enterprise; per-user auth; rate limiting.
- See `TESTING.md` for byte-diff matrix and the one deliberate `pixel`+invalid deviation.
