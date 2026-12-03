# Badge rendering

Exact SVG output. No external renderer, no runtime fonts, no rasterization. All logic is in
`lib/badge/*`; rendering is pure.

## Public API

```ts
renderBadge({ label, message, color, style }): string
renderErrorBadge(label, message, style): string   // color 'e05d44'
renderPixel(): string                            // exact 1x1, no newline
isBadgeStyle(value): value is BadgeStyle
BADGE_STYLES = ['flat','flat-square','plastic','for-the-badge','pixel']
```

`style` invalid is never passed; the API route maps unknown -> `flat`. `color` is normalized to
6-digit hex without `#` (input case preserved; named colors lowercase) by `normalizeColor`, else
route renders an error. `label` and `message` are raw; `renderBadge` applies `poserText` +
escaping. `message` for real badges is `formatCount(count + base, abbreviated)`. `color` used
raw after normalization; error color `e05d44`.

## Styles

### `flat` (default)

Height `20`. `W = round1(standardBoxWidth(label) + standardBoxWidth(message))`; `rx=3`; left
`#555`, right `#<color>`; `<mask>`; `<linearGradient id="b">`; top shadow duplicate; `font-
family="DejaVu Sans,Verdana,Geneva,sans-serif" font-size="11"`; text `x=round1(vendorWidth/2)
+1`, `x=round1(vendorWidth + round1(valueWidth/2) -1)`, `y=14/15`. Ends `\n`.

### `flat-square`

Same as flat with `rx=0`. Ends `\n`.

### `plastic`

Height `18`. `rx=4`. `#555`, `#<color>`, 4px value strip, `id="smooth"`. `y=12/13`. Ends `\n`.

### `for-the-badge`

Height `28`. Uppercases label + message (`toUpperCase`, `poserText` applied first). `font-
family="Verdana,Geneva,DejaVu Sans,sans-serif" font-size="10" letter-spacing="1.1"`, `text-
rendering="geometricPrecision"`, bold value. `role="img"`, `aria-label`, `<title>`. `W =
forTheBadgeWidth(uppercaseRaw, metrics) + 20` per segment. Tab indentation in output. Ends `\n`.
Robust escaping (this app; komarev can emit HTTP 500 for `&`/`<` here; we render valid SVG).
Reference komarev uses `mb_strtoupper`.

### `pixel`

`<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>`. No newline. No text. No
color. The counting write still occurs (see `API.md`); output is invisible.

## Color normalization

`normalizeColor(value)`:

1. `trim`.
2. named color: exact key on trimmed string, before `#` handling; `#red` is **not** named `red`.
   lowercase keys; case-insensitive hex only. Named list in `colors.ts`.
3. strip one leading `#` for hex.
4. `#RGB` -> expand duplicate.
5. require `/^[0-9a-f]{6}$/i`.
6. else `null` -> error badge `Color not valid <originalParam>`.

Returns 6 hex digits without `#`, preserving input case; named colors are lowercase keys;
templates prepend `#`. `red` -> `e05d44`. `00FFAA` -> `00FFAA`. `#0fa` -> `00ffaa`. `#0FA`
-> `00FFAA`. `blue` -> `007ec6`. `labelColor`/`logo` not supported.

## Text normalization (`poserText`)

Order (Poser parity), applied before escaping and, for FTB, before uppercase + width:

1. `/--+/g -> '-'`
2. `__ -> \u0000`
3. `_ -> ' '`
4. `\u0000 -> '_'`

`A--B` -> `A-B`; `A__B` -> `A_B`; `A_B` -> `A B`. `--` only inside label; a label `-` is
normalized. (Usernames disallow `--`, but labels don't.)

## XML escaping

Text content:
- `&` -> `&amp;` unless already `&name;`/`&#N;`/`&#xN;` (komarev `htmlspecialchars(...,
  double_encode=false)`).
- `<` -> `&lt;`, `>` -> `&gt;`.
- `"` not escaped in text; `'` not escaped.
- `prepareText` = `escapeText(poserText(...))`.

Attributes:
- FTB `aria-label`/`title`: `escapeRawAttribute` escapes `&`, `<`, `>`, `"` (no entity
  preservation). After uppercase. `&amp;` in input becomes `&amp;AMP;`.
- Non-FTB no attributes carry user text.
- `Content-Type` + `nosniff`.

## Measurement

`lib/badge/measure.ts`, embedded `lib/badge/fonts/*.json`. `unitsPerEm`, `defaultAdvance`,
`missingAdvance`, `em`, `glyphs`. No runtime font files; no network.

Standard (flat/flat-square/plastic):
```
advance(char) = glyphs[char] ?? missingAdvance
width = sum(advance) / unitsPerEm * 11
box   = round((width + 10) * 10) / 10     // round1; unknown chars counted as missingAdvance
total = round1(vendor + value)
```
Width is computed on escaped text (Poser parity) for standard styles; on raw uppercase for FTB.

FTB:
```
letterSpacing=0.1, fontSize=10
for each char in uppercaseRaw:
   advance = glyphs[char]; if undefined continue;   // skip unknown, do NOT add missing
   width += advance/unitsPerEm*10 + em*0.1*10/unitsPerEm
box = width + 20
total = vendor + value    // not rounded; widths like 157.45458984375
```
`vendor` metrics `verdana`, `value` `verdana-bold`. `<title>` string `${label}: ${value}`.

`formatCount` then feeds `message` width. `phpRound` PHP-style half-up. `round1` used inside
geometry.

## Number formatting (`formatCount`)

Stored integer + `base`. `abbreviated`:

- not abbreviated: comma grouping `/\B(?=(\d{3})+(?!\d))/g`, no decimal, `0` -> `0`.
- abbreviated: divide by 1000 repeatedly while `>=1000`, max `Qi`; one decimal `phpRound`;
  suffix `['','K','M','B','T','Qa','Qi']`. `327`->`327`, `1300`->`1.3K`, `123456`->`123.5K`,
  `1000000`->`1M`. PHP `round($n,1)` parity. Counts are non-negative integers.

komarev parity; see `formatCount` in `lib/badge/format.ts`.

## Base count (`parseBase` + route)

- absent -> no base. `base=` empty -> error. `base= ` -> error.
- raw string, no trim, `/^\d+$/`. `0`,`000`,`0327` ok. `-`,`+`,`.`,`,`,`x`,`Infinity`,`1e3`,
  whitespace inside/around -> error `The base count must only contain digits`.
- `Number(value)`, `Number.isSafeInteger` else `The maximum number of views has been reached`.
- `count = stored + base`. Not applied to error badges. `base=0` no change.

## Font metrics regeneration

Metrics were generated from Poser's SVG fonts, not from npm fonts. Script:

```bash
node scripts/build-font-metrics.mjs <poser-font-directory>
# reads DejaVuSans.svg, Verdana.svg, Verdana-Bold.svg
# writes lib/badge/fonts/{dejavu-sans,verdana,verdana-bold}.json
```

Parses `units-per-em`, `horiz-adv-x`, `<missing-glyph>`, `<glyph unicode=...>`, XML entities,
single-codepoint glyphs. `em = glyphs['m'] ?? defaultAdvance`. Requires Poser's `Resources/
fonts`. Not run in normal builds; `npm run fonts:build` expects a directory. Commit generated
JSON. No `.ttf/.woff` shipped.

## Parity

`npm run check:badge` (`tsx scripts/verify-badge.ts`) byte-compares against real komarev-captured
SVGs in `scripts/fixtures`:

- `badge-flat.svg`, `badge-flat-square.svg`, `badge-plastic.svg`, `badge-for-the-badge.svg`,
  `badge-pixel.svg`, `badge-empty-label.svg`, `badge-custom.svg`.

Canonical parity case used throughout: `label=Profile views`, `message=327`, `color=00ffaa`,
flat width `110.2`, FTB `PROFILE VIEWS: 327`, `base=327`. Live `komarev.com` diffs + full
matrix in `TESTING.md`. `.ref/` reference source/fixtures are gitignored and not required.

## Known deliberate deviations

- `for-the-badge` + `&`/`<`/`&amp;` in label: this app emits valid escaped SVG; komarev emits
  HTTP 500/empty. Normal labels are byte-identical.
- `pixel` + invalid params: this app returns 1x1; komarev may return HTTP 500 empty.
- `render.ts` robustness; no other known byte differences for supported params.
