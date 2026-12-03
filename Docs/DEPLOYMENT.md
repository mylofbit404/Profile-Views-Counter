# Deployment

Target: Vercel free tier. Nothing else required. No cron, no worker, no GitHub token, no
keepalive. Counters persist in Upstash Redis independently of traffic.

## Prerequisites

- Node.js >= 20.9 builds locally; Vercel uses its own Node 20+.
- `npm install`, `npm run build` passes.
- An Upstash Redis database (free tier is sufficient; check current Upstash free-tier limits).
  You can create it in Upstash directly or via Vercel Marketplace.
- A GitHub/GitLab/Bitbucket repo to import (or `vercel deploy`). Not required for local.

## Vercel project

1. **Import** the repo. Framework preset **Next.js** (auto). Build `npm run build`; output
   auto; no `vercel.json`, no custom server, no `output:'standalone'`.
2. **Root directory** repo root. Node `>=20.9`. No build-time secrets required; env is read at
   request time. `next.config.ts` ships `/ghpvc -> /api/badge`.
3. **Environment variables** (Project Settings -> Environment Variables; Production/Preview/
   Development as needed; server-only, NOT `NEXT_PUBLIC_*`):

   | Variable | Value |
   |----------|-------|
   | `UPSTASH_REDIS_REST_URL` | `https://....upstash.io` Upstash REST `https` base URL |
   | `UPSTASH_REDIS_REST_TOKEN` | Upstash REST token (not the Redis password; server-only) |
   | `KV_REST_API_URL` | if using Vercel KV/Upstash integration and not `UPSTASH_*` |
   | `KV_REST_API_TOKEN` | same |
   | `GHPVC_PUBLIC_URL` | optional `https://profile.example.com` |

   If you connect Upstash from Vercel **Marketplace -> Upstash**, `KV_REST_API_URL` +
   `KV_REST_API_TOKEN` are typically injected automatically. Both naming schemes are accepted.
   `UPSTASH_*` wins if both. Redeploy after adding envs. Do not commit tokens. `.env`, `.env.*`
   (except `.env.example`) are gitignored; `.env.example` has empty placeholders only.
4. **Custom domain**: add in Vercel; update `GHPVC_PUBLIC_URL` to `https://your-domain`. Else
   `x-forwarded-host`/`x-forwarded-proto` produce correct absolute embeds. On preview
   deployments, leave `GHPVC_PUBLIC_URL` unset to avoid pointing embeds at preview URLs, or set
   it only on Production.
5. **No `GHPVC_DATA_FILE` on Vercel**: filesystem is ephemeral; ignored when `VERCEL` is set.

## Why counts survive idle

- Vercel serverless has no persistent disk and no guaranteed process.
- Counts live in **Upstash Redis REST**, not app memory; nothing requires periodic visits.
- `CounterStore` uses `INCR`; no in-process source of truth in production; singleton per
  instance is just a client cache, not data.
- No cron, no scheduled function, no ping, no TTL, no expiry set on keys.
- Redis free tier persists data; Vercel scales to zero without affecting Redis. Cold starts
  don't reset counts.
- If Redis is unreachable, app falls back to memory and reports `memory`/`persistent:false`
  instead of claiming persistence; counts during degraded mode aren't durable. It recovers
  once Redis succeeds.
- Without Upstash on Vercel, app uses **memory**, `persistent:false`, counts reset on cold
  start. UI shows warning. This is not a persistent deployment.

## Vercel free-tier limits (honest)

- Vercel Hobby: free monthly **invocations, bandwidth, compute**; serverless **cold starts**;
  no cron on Hobby; no custom domains limit issues generally; `force-dynamic` means no static
  caching of badge. Exact quotas change; check Vercel's current Hobby limits.
- Upstash free: free **commands/day, storage, bandwidth**; `INCR`+`GET`+`MGET` are 1-N commands;
  no cron needed. Public badges can generate traffic; exceeding free quota degrades to memory
  (warning) or `Counter unavailable`. Check Upstash's current free tier.
- No background jobs, no queues, no warm pings. Keepalive pings would only consume quota; not
  needed.
- `runtime='nodejs'`, `maxDuration` default; Upstash timeout 3000ms inside function.

## Build & start

```bash
npm install
npm run typecheck
npm run build
npm run start            # local production
npm run check:badge      # optional parity
```

On Vercel, only `npm run build` runs. `tsx`/`check:badge` are devDependencies, not runtime.

## Post-deploy verification

Use your production origin (`O=https://your-app.vercel.app` or custom domain):

```bash
# storage backend + persistence
curl "$O/api/stats?username=nashzhee404"
# expect status.backend === "upstash", persistent === true on production

# exact komarev-style badge, no increment
curl -i "$O/ghpvc?username=nashzhee404&color=00ffaa&style=flat-square&preview=1"
# Content-Type image/svg+xml; Cache-Control no-cache...; 200; width 110.2 height 20

# pixel
curl "$O/ghpvc?username=nashzhee404&style=pixel&preview=1"

# explicit write
curl -X POST -H 'Content-Type: application/json' -d '{"username":"nashzhee404"}' "$O/api/views"

# read back
curl "$O/api/stats?username=nashzhee404"
```

- Page `/` renders; `/ghpvc` rewrite works; `/api/badge` direct works.
- `preview=1` doesn't change counts; `/api/stats` doesn't; `Copy` output is `/ghpvc` (no
  `preview`); `Open`/`Download` use `preview=1`.
- Absolute embed origin matches `GHPVC_PUBLIC_URL` or your domain.
- No `X-Powered-By`; `nosniff`.
- Local `memory` warning disappears once Upstash is connected and `backend==='upstash'`.

## Local production-like

```bash
npm run build && npm run start
# no env -> file backend .data/views.json, persistent:true locally
```

With `GHPVC_DATA_FILE` you can point local JSON elsewhere. `.data` gitignored. `.ref` reference
gitignored. Not used on Vercel.

## Troubleshooting

| Symptom | Check |
|---------|-------|
| `backend: memory` on Vercel | `UPSTASH_REDIS_REST_URL/TOKEN` or `KV_REST_API_URL/TOKEN`; redeploy; not `VERCEL`-only memory. |
| counts reset on cold start | not using Redis; `persistent:false`. |
| `persistent:false` after Redis worked | `degraded`; Redis reachable? token? 3s timeout? fallback memory active; `Counter unavailable`. |
| `Color not valid` | `color=` empty? named exact? 3/6 hex? `#`? invalid named. |
| `The base count must only contain digits` | `base=` empty / spaces / `+`/`-` / non-digit. |
| `Counter unavailable` | store total failure; Redis; logs. |
| `/ghpvc` empty | rewrite; `next.config.ts`. |
| `302 /` | empty username. |
| wrong embed origin | `GHPVC_PUBLIC_URL`. |
| GitHub not counting | Camo cache; `Cache-Control`; `preview=1` accidentally in copied URL? `Copy URL` doesn't add preview. `github-camo` UA. |
| `memory` locally | no Upstash; expected file/memory. |
