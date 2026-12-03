# Attribution

ghpvc studio is an independent implementation. Not affiliated with GitHub, komarev, PUGX,
Anton Komarev, Bitstream, Microsoft, or any other vendor. GitHub's Camo image proxy is not
part of this project; `github-camo` user-agent matching is compatible behavior, not a
GitHub API integration.

## Compatible output

Badge SVGs are validated **byte-for-byte** against live `https://komarev.com/ghpvc/` and
against the PUGX/Poser renderer reference. The following facts were derived from observed
output and from reading reference source during development. No reference source is shipped.

- **komarev** `github-profile-views-counter` (MIT, (c) Anton Komarev). Path `/ghpvc`, params,
  `Profile views`, `blue`, `base`, `abbreviated`, `label=`, invalid style->flat, `github-
  camo`, `pixel`, `Cache-Control`, error badge `e05d44`, error wording, `Count`, `Username`.
  Reference source was in `.ref/ghpvc-src` during development (gitignored, not required).
- **PUGX/Poser** `badge-poser` (MIT, (c) PUGX). `Badge::COLOR_SCHEME`, `escapeValue`, `poser`
  text normalization, `SvgFlatRender`, `SvgFlatSquareRender`, `SvgPlasticRender`,
  `SvgForTheBadgeRenderer`, `SvgTextSizeCalculator`, `GDTextSizeCalculator`, `LocalSvgRenderer`
  templates, `renderPixel`, `renderBadgeWithError` `red`, `DEFAULT_FORMAT svg`, named colors,
  3/6 hex. Reference in `.ref/poser` during development (gitignored). No PHP shipped.

This project's own code (Next.js app, renderer reimplementation, store, UI, CSS, docs, scripts)
is **MIT** (see `LICENSE`, (c) 2026 ghpvc studio contributors). Badge output produced by this
project is generated content; producing byte-identical SVG to komarev doesn't grant rights in
komarev's code. We don't ship komarev or Poser code, so no PHP license file is bundled; we
attribute here. If you copy komarev's PHP or Poser source separately, retain their MIT notices.

## Typefaces

No font files are shipped or fetched at runtime. `lib/badge/fonts/*.json` stores only numeric
advance-width metrics + `unitsPerEm`, extracted by `scripts/build-font-metrics.mjs`.

- **DejaVu Sans** (Bitstream Vera Fonts Copyright + public-domain changes; DejaVu changes
  public domain). Used by komarev/Poser for standard badge text. We include metrics, not the
  font. `font-family="DejaVu Sans,Verdana,Geneva,sans-serif"`. Check the DejaVu license if you
  re-add font files.
- **Verdana** / **Verdana Bold** (Microsoft; licensed for use as a font, but not redistributed
  here). Only `horiz-adv-x` tables extracted for width matching; output names `Verdana,Geneva,
  DejaVu Sans,sans-serif`. Font rendering is done by the viewer's system, not shipped. Check
  Microsoft font terms if you embed/redistribute fonts.

UI page fonts are **system stacks** (`--font-sans`, `--font-serif`, `--font-mono`); no web
fonts. `app/icon.svg` is original.

## Screenshots

`Docs/assets/*.png` are real local screenshots of this app. Not third-party images. No emoji,
no stock art.

## Assets

- `app/icon.svg` original.
- `scripts/fixtures/*.svg` real komarev-captured output + one `preview=1` output; not
  third-party code.
- `.env.example` placeholders. No secrets. `.ref` not shipped.
