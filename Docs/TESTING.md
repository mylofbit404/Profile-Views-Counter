# Testing

What is verified, with what commands, what isn't. No claims without a run. This app has no test
framework; verification is a byte-parity harness + runtime smoke + typecheck + build.

## Commands

```bash
npm run typecheck      # tsc --noEmit
npm run build          # next build (Node runtime; / /api/* dynamic; / static)
npm run check:badge    # tsx scripts/verify-badge.ts
npm run start          # production server on :3000
```

`npm run check:badge` requires `tsx` (devDependency). `.ref/` not required. Fixtures tracked in
`scripts/fixtures/`.

## Parity harness

`scripts/verify-badge.ts` byte-compares `renderBadge(...)` vs real komarev-captured SVGs. 7
snapshots pass. Canonical `label=Profile views`, `message=327`, `color=00ffaa`, `base` resolved
by caller. Run in CI optionally.

Fixtures: `badge-flat`, `badge-flat-square`, `badge-plastic`, `badge-for-the-badge`, `badge-
pixel`, `badge-empty-label`, `badge-custom`. `.ref` has originals.

## Byte-parity matrix (verified against live komarev.com)

Local app `preview=1`, `base=327`, throwaway username `ghpvcparity7x2026`, remote komarev
throwaway + `base=327`, compared raw bytes (not whitespace-normalized). **Match** unless noted.

| Case | Result |
|------|--------|
| default `flat`, `Profile views`, `blue`, `327` | match (`110.2x20`; flat sample `00ffaa` also match) |
| named color `green` + `plastic` + `abbreviated=true` + `base=1300` | match `1.3K` |
| `for-the-badge` custom `Visitors` + `abbreviated` + `base=123456` | match `1.3K`/`123.5K`; `PROFILE VIEWS`/`VISITORS` |
| invalid `style=nope` -> `flat` | match |
| empty `style=` -> `flat` | match |
| `label=Profile_views` (`__`/`_` -> ` `) | match |
| `label=` empty -> value-only | match |
| `label=` empty `flat` `007ec6` fixture | match |
| `label=A--B` | match `A-B` |
| `label=A__B` | match `A_B` |
| `label=Say "hi" & <ok>` `flat`/`plastic` | match escaped; local valid; **remote `for-the-badge` returns HTTP 500 empty** |
| `label=Fish &amp; chips` | match non-FTB; FTB differs (local valid) |
| `label=Hello world` / accented / `A__B` / `A--B` | match |
| `color=00FFAA` / `color=#0fa`->`00ffaa` / named case... | match (named keys lowercase; hex case-insensitive) |
| `color=zzz` -> `Color not valid zzz` | match |
| `color=` empty -> `Color not valid ` | match |
| `base=327` (`base=0327` too) | match `327` |
| `base=0`/absent | match |
| `base=1300&abbreviated=true` -> `1.3K`; `base=123456` -> `123.5K`/`1.3K`... | match |
| `abbreviated=false` (non-empty) -> **true** | match `1.3K` |
| `abbreviated=0` -> false; `abbreviated=` -> false; `abbreviated=no`->true | match |
| `base=abc` / `-5` / `+5` / `1.5` / `empty base=` / `base= ` / `base=%200%20` | match `The base count must only contain digits` |
| `base=` huge -> `The maximum number of views has been reached` | match wording; exact huge-int edge not exhaustively diffed |
| `bad--name` -> invalid username wording | match |
| `bad_name`, `_lead`, `trail-`, `-`, `a b`, `@user`, `user@`, `.`, 0-len, **40-char** | invalid wording; `@user` invalid |
| **41+ / >39** `Expected a value to contain at most 39 characters. Got: "<trimmed>"` | match wording; trimmed |
| `style=pixel` + valid -> exact 1x1 no `\n` | match |
| `style=pixel` + **invalid username** | **local 1x1; komarev HTTP 500 empty** |
| `style=for-the-badge` `aria-label`/`title` uppercase `PROFILE VIEWS: 327`; `role=img` | match normal |
| `style=plastic` `rx=4`, `smooth`, `y=12/13`; `flat-square` `rx=0` | match |
| non-pixel trailing `\n`; pixel no `\n` | match |
| `Cache-Control`/`Content-Type` | set; `nosniff`; `inline` |
| `label=` + `preview`/`v`/`retry` extra params | unknown ignored |

See `Docs/API.md`, `Docs/BADGE-RENDERING.md`, `Docs/ATTRIBUTION.md`. Counts compared with
`base=327` so stored counts don't affect bytes; `preview=1` locally so no self-increment.

## Runtime smoke (built server)

Verified on `npm run build && npm run start` (port 3107 test) with `file` backend:

- `preview=1` render does **not** change `/api/stats` count.
- app `preview=1&v=...&retry=...` images don't increment.
- `Open`/`Download` `preview=1` don't increment.
- `/ghpvc` **without** `github-camo` UA does **not** increment (this app + komarev).
- `/ghpvc` **with** `User-Agent: github-camo ...` + not preview **increments by 1**.
- `POST /api/views {"username":...}` increments by 1; returns new `count`.
- `/api/stats?usernames=...` reads back exact stored; `invalid` separated; doesn't increment.
- `/api/stats` no usernames -> empty.
- file backend `persistent:true`, `backend:'file'`; no Redis `memory`/`persistent:false`.
- `/` server-rendered; `/ghpvc` rewrite; `/api/badge` direct; `302` empty username.
- Typecheck + `next build` pass; `check:badge` 7 snapshots pass.

## UI checks (real browser; no emoji; responsive)

- 1440 + 390 screenshots in `Docs/assets/`; **no horizontal overflow** (`scrollWidth===innerWidth`);
  `scrollWidth` equals `innerWidth` at 390; no offscreen elements.
- 1080/760/430 responsive; `prefers-reduced-motion`.
- Keyboard: focus-visible, skip link, radio styles, switches, `role=tablist` + `ArrowRight/
  ArrowLeft`, `Backspace`, `Enter`, `,`, space, `Esc` not required; copy works; `sr-only`.
- Live `aria-live`, `role=alert`, `aria-invalid`, `aria-pressed`, `aria-selected`.
- Clipboard fallback `execCommand` when no secure context; toast on failure.
- `Copy HTML/Markdown/URL`; `Download`/`Open` `preview=1`; `Copied`; no increments from app UI.
- `label=` -> value-only; alt falls back `Profile views`; batch embeds; `Public origin`.
- No GitHub API; no client counting; no secrets rendered; `NO_COLOR` n/a.
- No emoji; no ASCII art in app; code fences in docs have language tags.

## Not verified / known gaps

- **Production Vercel + Upstash** end-to-end byte diff against komarev on real production
  origin is a planned step (`P1` in `PLAN.md`); local + live komarev diffs done.
- Exact huge-integer (`>MAX_SAFE_INTEGER`) wording vs PHP int on every edge not exhaustively
  diffed; we error safe. PHP `round` on enormous numbers not tested.
- `for-the-badge` + `&`/`<` + `&amp;` + unknown-glyph widths: local valid; komarev may 500;
  metrics `missingAdvance`/FTB skip match for normal; not exhaustively diffed for every Unicode.
- `file` concurrency across processes; `degraded` not merged; not load-tested.
- No automated CI in repo; no screenshot diffing; no `@testing-library`.
- Remote komarev `github-camo` counting not re-tested on every case; semantic read from source.
- `Docs/assets` screenshots are snapshots; regenerate after UI changes.
- `app/icon.svg`, `LICENSE`, `PLAN`, `README`, `Docs` not asserted by `check:badge`.

## Regression checklist (when changing renderer)

1. `npm run typecheck`, `npm run build`, `npm run check:badge`.
2. Live byte-diff sample set above vs `https://komarev.com/ghpvc/?...&preview=1&base=327`
   (remember komarev ignores `preview`; use fresh remote username + `base=327`).
3. `pixel` exact, `label=`, invalid style/color/base/username, `base`, `abbreviated`, FTB.
4. Re-run runtime smoke; `/api/stats` counts unchanged by `preview`.
5. Re-shoot screenshots if UI changed.
