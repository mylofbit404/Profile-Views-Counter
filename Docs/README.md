# Documentation

Project-specific docs for ghpvc studio. Nothing here is a generic template. Start with the
top-level `README.md`, `PLAN.md`, and `LICENSE`; this folder covers the rest.

| Document | Covers |
|----------|--------|
| [`ARCHITECTURE.md`](ARCHITECTURE.md) | Request flow, module map, rendering pipeline, persistence, UI state, security boundaries, failure modes. |
| [`API.md`](API.md) | Exact HTTP contract for `/`, `/ghpvc`, `/api/badge`, `/api/stats`, `/api/views`; parameters; examples; counting; caching. |
| [`BADGE-RENDERING.md`](BADGE-RENDERING.md) | SVG templates, geometry, font metrics, color normalization, text escaping, parity fixtures, regenerating fonts. |
| [`DESIGN.md`](DESIGN.md) | Design language, tokens, typography, layout, components, responsive rules, accessibility, motion. |
| [`DEPLOYMENT.md`](DEPLOYMENT.md) | Vercel free-tier + Upstash steps; env; custom domain; build; verification; caveats. |
| [`OPERATIONS.md`](OPERATIONS.md) | Storage backends, keys, failover, migration `base`, backup/reset, abuse notes, health checks, troubleshooting. |
| [`TESTING.md`](TESTING.md) | Commands, parity matrix, runtime smoke test, accessibility/responsive checks, known deviations. |
| [`ATTRIBUTION.md`](ATTRIBUTION.md) | Licenses and attribution for komarev, PUGX/Poser, DejaVu, Verdana; no affiliation. |
| [`assets/`](assets/) | Screenshots referenced by README and DESIGN. |

## Quick commands

```bash
npm install
npm run dev          # http://localhost:3000
npm run typecheck
npm run build
npm run check:badge
```

## Key files

- `app/api/badge/route.ts`, `app/api/stats/route.ts`, `app/api/views/route.ts`
- `lib/badge/{render,measure,format,colors}.ts`, `lib/badge/fonts/*.json`
- `lib/store.ts`, `lib/settings.ts`, `lib/url.ts`
- `components/generator.tsx`, `components/badge-card.tsx`, `app/globals.css`
- `scripts/verify-badge.ts`, `scripts/fixtures/*.svg`, `scripts/build-font-metrics.mjs`
