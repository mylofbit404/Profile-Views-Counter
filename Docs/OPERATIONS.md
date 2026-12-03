# Operations

Storage, keys, failover, migration, backup, abuse, health, troubleshooting. App-specific.

## Storage backends

`lib/store.ts` chooses **once per process** (`globalThis.__ghpvcCounterStore`):

1. **`upstash`** if `UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN`, else
   `KV_REST_API_URL` + `KV_REST_API_TOKEN`. `persistent:true`. `POST` JSON `["CMD",...]`,
   `Authorization: Bearer <token>`, `Content-Type`, `cache:no-store`, `AbortSignal.timeout(3000)`.
   `INCR`, `GET`, `MGET`. Non-ok -> throw; `error` in body -> throw. URL trailing `/` removed.
   Server-only token.
2. **`file`** if no Redis AND `!process.env.VERCEL`. `GHPVC_DATA_FILE` else
   `<cwd>/.data/views.json`. `persistent:true`. Read JSON object once, cache; write atomic
   temp + `rename`, ordered `writeQueue`, `mkdir`. ENOENT -> `{}`; invalid JSON -> `{}` +
   log. Not used on Vercel. Not concurrency-safe across multiple local processes.
3. **`memory`** if no Redis AND `VERCEL`, or always as **fallback**. `persistent:false`. Not
   durable. No seeding. On Vercel without Redis this is primary; UI warns.

Key: `ghpvc:views:v1:<lowercase-username>`. Value integer string. No TTL, no expiry, no
`DELETE`, no reset API. `KEY_PREFIX` versioned for future migration.

## Counting + reads

- `increment` = `INCR` (atomic; returns new). `/api/views` increments; Camo non-preview
  increments; memory/file increments equivalently.
- `get`/`getMany` read; `/api/stats` + `preview` + non-counting + `Open`/download use reads.
- `base` not applied to stored. `stats.count` stored only. `base` per-request render.
- No `increment` on invalid username/color/base; no `increment` on `preview`; no `increment`
  on `pixel` invalid; `pixel` valid + camo counts.
- `/api/stats` `getMany` `MGET` one call; memory/file `getMany`.

## Failover semantics

`CounterStore.primary` + `memory` `fallback`:

- On `primary` throw: `degrade(action, error)`, `degraded=true`, use `fallback`. Badge still
  renders. `status()` -> `memory`,`persistent:false`. Log once per action; console error.
- On next primary success, `degraded=false`. **Memory fallback writes are not backfilled**;
  counts accrued during degraded mode can diverge. `degraded` reset doesn't merge.
- If `CounterStore` total throw propagates from route `try`, badge `Counter unavailable`;
  `/api/stats` 500; `/api/views` 500.
- `/api/stats` catches store error -> `ok:false`. Empty list no store call.
- `preview` reads can also degrade. Counts shown by UI can dip/diverge during outage.

## Health checks

```bash
curl -fsS "$O/api/stats?username=nashzhee404"
curl -fsSI "$O/ghpvc?username=nashzhee404&style=pixel&preview=1"
curl -fsS "$O/" -o /dev/null
```

Expect `ok:true`, `backend`, `persistent`, `Counter unavailable` absent. No `/health` endpoint.
Vercel logs show `[ghpvc]` on store errors. Redis can be checked with `PING`/`INFO` directly
outside app. `Counter unavailable` in SVG + `memory` status = degraded.

## Migration from komarev

You cannot copy komarev's Redis keyspace automatically (different store). Options:

- **`base`**: render `&base=<old-total>` (digits). Does not write `ghpvc:views:v1`. Use when
  moving a profile; `Copy URL` then include `base`. New counts add to base at render. Not a
  stored migration. `base` not persisted.
- **Initialize**: `POST /api/views` N times is slow; no bulk-set API; not recommended. `base`
  is the intended mechanism. There is no `SET` endpoint.
- **Redis copy**: if you run Upstash yourself, copy keys to `ghpvc:views:v1:<username>`
  integer values. No `TTL`. Redeploy. Not an app feature.

## Backup / restore / reset

- **Upstash**: use Upstash backups/dump/`redis-cli --rdb`/REST `KEYS ghpvc:views:v1:*` +
  `GET`. No app export. Persist externally. No `DUMP` endpoint in app.
- **File**: copy `.data/views.json` (`GHPVC_DATA_FILE`). Not Vercel.
- **Reset**: no UI/API reset. Remove key in Redis (`DEL ghpvc:views:v1:<user>`) or clear file;
  careful: destructive. `base` cannot undo stored. No `rm` provided by app. (This is a manual
  operator action outside app, not generated code.)
- No tampering with app logs/checks. (Repo isn't a git repo; `.data`/`.ref` gitignored.)

## Abuse / safety

- `/api/views` public; can inflate. Validated; max 50; no auth; documented. Not a security
  counter. Rate-limit at platform/proxy if needed (not built).
- `github-camo` UA is not proof; counts are soft.
- GitHub Camo caching reduces duplicate fetches; `no-store` set.
- Username can't carry XML/URL injection; embed escaping; `nosniff`.
- No secrets in output; no `NEXT_PUBLIC` token; no logging of token; no user data stored
  besides counters.
- Fairness/shared resources: no Redis quota handling beyond failover; nothing takes over other
  tenants' work; no external jobs.

## Known operational deviations / non-goals

- `for-the-badge` + `&`/`<` labels render valid SVG (komarev can 500).
- `pixel` + invalid params returns 1x1 (komarev can 500).
- No distributed lock for `file` backend; production should use Upstash.
- `degraded` doesn't merge memory fallback writes.
- No Redis backup/reset/migration scripts; no `GET /api/views`.
- No rate limiting, no auth, no webhooks, no export.
- No cron keepalive (unnecessary).
