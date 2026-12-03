# Design

Calm precision instrument. Off-white paper, ink, hairlines. No emoji, no glassmorphism, no
gradients except the badge's own shadow. One accent, derived from the selected badge color.
Badge-bar identity: a small two-part `ghpvc|studio` wordmark.

All tokens and components live in `app/globals.css`. No design framework. The `.generator`
element sets `--accent: #<color>`, so focus rings, borders, and accent surfaces follow the
badge color. See `README.md` and `Docs/assets/`.

## Principles

1. **Quiet**: spacing + hairlines over shadows. `--radius:8px`, `1px` borders, minimal shadow.
2. **Exact**: badge SVG rendered unmodified; UI never restyles the SVG. Pixel mode shows a
   1x1 note, not a fake badge.
3. **Calm**: honest live state, no motion for its own sake, reduced-motion honored.
4. **Readable**: WCAG-appropriate contrast in light page + light/dark preview; visible focus;
   no color-only meaning (`ok`/`err` + text).
5. **No emoji**. No ASCII art in the app. Semantic colors only.
6. **Practical**: copy/download/open are one click; shareable URL; keyboard.

## Tokens

```css
:root {
  --paper: #f4f2ec;        /* page */
  --paper-deep: #eeebe2;   /* deeper page */
  --panel: #fcfbf7;        /* panels */
  --ink: #171613;          /* primary text */
  --ink-soft: #4d4941;     /* secondary text */
  --muted: #6f6a5f;        /* captions, kickers */
  --line: #ddd8cc;         /* hairlines */
  --line-strong: #c3bdae;  /* stronger borders */
  --accent: #00ffaa;       /* selected badge color */
  --ok: #23684a;           /* live/ready, success */
  --err: #a13a2a;          /* errors */
  --warn: #8a5a00;         /* syncing/warn */
  --radius: 8px;
  --font-sans: ui-sans-serif, -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif;
  --font-serif: "Iowan Old Style", "Palatino Linotype", Palatino, "Book Antiqua", Georgia, serif;
  --font-mono: "SFMono-Regular", ui-monospace, "Cascadia Mono", Menlo, Consolas, monospace;
}
```

### Preview surface tokens

`.preview-light` (`#fcfbf6` + 18px dot grid, `--surface-*` light) and `.preview-dark`
(`#171613`, `#3b382f`, `#211f1a`, `#f4f1e8`, `#aca697`, `#f0937f`). Focus outline switches to
light in dark. 1px / 2px zoom scales only `img` height, not SVG bytes.

### Badge tokens (inside the SVG, not CSS)

`#555` vendor, `#<color>` value, `#010101` shadow `fill-opacity=.3`, `#e05d44` error, `#fff`
text. These are the SVG itself; CSS doesn't alter them. `object-fit:contain`, `max-width:100%`,
`decoding="async"`, `draggable=false`, `alt`.

## Typography

- **UI**: system sans, 16px base, `1.55`.
- **Display**: hero `clamp(3.4rem,6.4vw,5.6rem)`, weight 600, `-0.055em`, serif italic
  `em` "you keep." with `#8fe9cb` underline; `text-wrap:balance`.
- **Mono**: kickers `0.12em` uppercase, `9.5-10px`, chips, URLs, embed code, counts, tokens.
- **Code/embed**: `pre`/`code`, no wrapping issues, `tabIndex=0`.
- No web fonts. Badge uses DejaVu/Verdana inside SVG. Page uses system stacks.

## Layout

- `.site-shell` `width:min(1240px,100%)`, `padding:0 32px`, `margin:0 auto`.
- `.site-head` height 84 (72 mobile), space-between, `border-bottom`.
- `.masthead` 2-col `1.05fr/0.95fr`, gap 72, `align-items:end`, `padding:84px 0 64px`;
  `.fact-row` 3-col.
- `.generator` 2-col `400px 1fr`, gap 28, `margin-bottom:100px`.
- `.controls` `#fcfbf7`, `1px` + `3px accent` top, radius 8, `padding`.
- `.preview-panel` `#fcfbf7`, radius 8, `padding`.
- `.style-grid` 2-col (3 @1080, 2 @760); `.style-option`; `.swatches`; `.badge-actions`.
- `.embed-*`, `.toast-region`, `.site-foot`.

Breakpoints:
- **1080**: masthead 1-col; generator 1-col; style 3-col.
- **760**: `padding 0 18px`; head 72; style 2-col; `badge-actions` 2-col 50%; embed-head
  column; toast bottom 16; site-foot column.
- **430**: hide first nav link; smaller h1; `fact-row` 3-col small; `segmented` padding; refresh
  margin.
- **reduced-motion**: `animation-duration .01ms`, `transition-duration .01ms`, no smooth scroll.

## Components

### Page

`skip-link`, `wordmark` `ghpvc|studio`, `site-nav` `Generator` + `Raw badge`, masthead
`eyebrow` "GitHub profile views", `fact-row` Storage/Output/Hosting, `site-foot`. No human-
written claims about counts; counts come from `/api/stats`.

### Generator

- `.panel-head`, `.field-group`, `legend`, `.field-label`, `.field-help`, `.field-error`.
- **Accounts**: `.account-chip` `@name` + remove; `@` input; `Add`; Enter/`,`/space; Backspace;
  max 12; invalid message `role="alert"`.
- **Style**: radio `.style-option` + `StyleSample` miniature (real shapes; `1 x 1` pixel note).
- **Color**: `.swatch` 12 presets + `.native-color` + custom hex; `.color-caption`;
  `has-error`. Accent updates `--accent`.
- **Label**: `maxLength=32`; `Clear the label to render the value on its own.`; default
  `Profile views`.
- **Base**: numeric; `has-error`; exact `The base count must only contain digits`.
- **Abbreviate counts**: switch; `12.3K`.
- **Preview**: `.live-state` `Live/Syncing/Sync error/Waiting`; toolbar light/dark + 1x/2x +
  `Refresh`; `.storage-note` when `!persistent`; `.preview-foot` `Synced`, backend,
  `Preview reads do not increment.`; `.preview-empty` + `Use nashzhee404`.
- **BadgeCard**: account link + remove; `<img>` exact SVG; `Rendering SVG`; `Retry`; `Reading
  counter`; count `X views on this deployment`, or `X shown` + `Y stored + Z base`; `Test +1`;
  `Copy HTML`, `Markdown`, `SVG`, `Open`, `URL`; `Copied`; `Saving`; pixel note.
- **Embed**: `role=tablist`, `HTML/Markdown/URL`, roving `tabindex`, `ArrowRight/ArrowLeft`,
  `role=tabpanel`, `Copy`/`Copy all HTML`/`Copy URLs`, `<pre>`, `Public origin`. Batch joins
  `\n`. Empty: `Add a GitHub account...`.
- **Feedback**: `Copied` 1.8s; toast 2.8s `aria-live`; `toast-region`.

### Buttons / inputs

`.button`, `.button-dark/.primary`, `.button-quiet`, `.button-small`, `.button-code`;
`.text-input`, `.input-shell`, `@/#` prefixes, `has-error`, `:focus-within`; `.text-button`;
`.icon-button`. No `disabled` styling beyond opacity. No hover-only info.

## Interaction

- `aria-live` on `.live-state` + `.toast-region`; `role=alert` errors; `aria-invalid`;
  `aria-describedby`; `aria-pressed`; `aria-selected`; `sr-only`; `aria-hidden` decorations.
- `:focus-visible` `2px solid` ink (light on dark); keyboard tabs; skip link; no positive
  tabindex except tabpanel `0`.
- `prefers-reduced-motion`.
- `NO_COLOR`/dark-terminal not relevant (web); UI always readable. (CLI `NO_COLOR` rule applies
  to generated CLI programs, not this web app.)

## No emoji / no art

No emoji anywhere. No ASCII/ANSI art. `app/icon.svg` is a simple two-tone badge mark, no art.
Screenshots in `Docs/assets/` are real local renders. Semantic color only.

## Screenshots

`Docs/assets/generator-desktop.png`, `Docs/assets/generator-mobile.png`, and `...-top.png`;
real app, `nashzhee404`, `00ffaa`, `flat-square`. Not placeholder art.

## Rationale

Calm instrument + exact output + trust. Accent tracks user's badge. Preview theme toggling
proves badge works on GitHub light/dark. `preview=1` + counts make "no self-inflation" visible.
