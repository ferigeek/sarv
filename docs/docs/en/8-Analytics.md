# Analytics Service

The Analytics Service is an independent FastAPI application under
`intelligence/analytics/analytics-api`. It serves JSON reports for the
analytics dashboard (UC-16). The React dashboard lives in the sibling
`analytics-ui` project.

The service has two database responsibilities and a cache:

- **Reports:** read-only queries against the core application database
  (`sarv`), specifically `event_logs`, `users`, and `posts`.
- **Authentication:** dashboard accounts in the separate `sarv_analytics`
  database.
- **Caching:** short-lived report responses in Redis; the core application
  data remains authoritative and is never copied into Redis permanently.

No platform data is copied into `sarv_analytics`; there is no ETL or
duplication pipeline.

---

## Overview

- Read-only on the core database, enforced at the SQLAlchemy connection level.
- Separate PostgreSQL database for dashboard accounts.
- Stateless JWT authentication; no server-side sessions.
- Pure JSON API; no templates or static dashboard files.
- Heavy range queries are bounded by `MAX_BUCKETS = 1000`.
- Hour-of-day aggregation is pinned to UTC.
- TF-IDF topic reports are cached in Redis with a configurable TTL and fail
  open when Redis is unavailable.

Dashboard coverage:

| Dashboard section | Endpoint |
|---|---|
| Activity | `GET /api/analytics/activity` |
| Event breakdown | `GET /api/analytics/events` |
| Post topics | `GET /api/analytics/topics` |
| User engagement | `GET /api/analytics/engagement` |
| Peak hours | `GET /api/analytics/peak-hours` |
| Post viewing time | `GET /api/analytics/viewing-time` |
| Feed-session viewing time | `GET /api/analytics/feed-viewing-time` |
| Trending/high-engagement posts | `GET /api/analytics/trending-posts` |
| Most-active users | `GET /api/analytics/most-active-users` |
| Main-app hot topics (public) | `GET /api/analytics/public/topics` |

---

## Project structure

```
intelligence/analytics/analytics-api/
  app/
    main.py                 # app setup, CORS, routers, lifespan
    config.py               # pydantic-settings
    db.py                   # read-only core engine + analytics engine
    cache.py                # Redis JSON cache with fail-open behavior
    models.py               # dashboard_users
    security.py             # bcrypt and JWT
    dependencies.py         # database sessions and current user
    errors.py               # 422 report validation errors
    routers/                # auth, health, and one router per dashboard section
    reports/                # SQLAlchemy aggregate queries
    schemas/                # Pydantic request/response models
  alembic/                  # dashboard account migrations
  tests/                    # stdlib unittest
```

---

## Quickstart

**Local, without Docker:**

```bash
cd intelligence/analytics/analytics-api
uv sync
uv run alembic upgrade head
uv run uvicorn app.main:app --reload --port 8001
```

The root `.env` is loaded automatically when the API runs from this directory.
At minimum it needs:

```dotenv
DB_HOST=localhost
DB_PORT=5432
DB_NAME=sarv
DB_USERNAME=postgres
DB_PASSWORD=...
ANALYTICS_DB_NAME=sarv_analytics
ANALYTICS_SECRET_KEY=...
REDIS_URL=redis://localhost:6379/0
```

Swagger UI is available at `http://localhost:8001/docs`.

Register the first and only dashboard administrator account:

```bash
curl -X POST http://localhost:8001/api/auth/register \
  -H 'Content-Type: application/json' \
  -d '{"username":"admin","password":"change-me-123"}'
```

Log in and call a report:

```bash
TOKEN=$(curl -s -X POST http://localhost:8001/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"username":"admin","password":"change-me-123"}' | jq -r .access_token)

curl "http://localhost:8001/api/analytics/activity?interval=1h" \
  -H "Authorization: Bearer $TOKEN"
```

**Docker:**

```bash
docker compose up --build analytics_api analytics_ui
```

The dashboard is served at `http://localhost:3002` and proxies `/api` and
`/health` to the API, so both run same-origin in production.

On a fresh Compose volume, PostgreSQL creates the database named by
`ANALYTICS_DB_NAME` through `docker/postgres/init/01-create-analytics-db.sh`.
Existing volumes do not run init scripts; create it once manually using the
configured database name:

```bash
docker compose exec postgres sh -c \
  'psql -U "$POSTGRES_USER" -c "CREATE DATABASE $ANALYTICS_DB_NAME;"'
```

---

## Dashboard

![Populated analytics dashboard](../assets/evaluation/analytics-dashboard.png)

The analytics dashboard is a React single-page application in
`intelligence/analytics/analytics-ui`, built with React 19, Ant Design 6,
`@ant-design/plots`, `react-router`, and `dayjs`.

Features:

- **Light, dark, and system themes.** The default follows the operating
  system; an explicit choice is persisted and a bootstrap script prevents a
  light-to-dark flash on first paint.
- **Routes** for overview, activity, event breakdown, post topics, trending
  posts, engagement, peak hours, viewing time, and most-active users.
- **Shared report filters** in the header: 24-hour, 7-day, 30-day, and custom
  ranges, an interval selector, and manual refresh. Filters live in the URL
  and validate the API's 1000-bucket limit.
- **JWT authentication** with login and registration screens, persisted
  tokens, and automatic sign-out on token expiry.
- **Post topic analysis** with aggregate TF-IDF scores, document frequencies,
  and a deterministic summary of the leading terms.
- Independent loading, empty, and error states per report with retry.

Local development:

```bash
cd intelligence/analytics/analytics-ui
npm ci
npm run dev
```

The Vite dev server proxies `/api` and `/health` to `http://localhost:8001`,
so the API must be running. Visit `http://localhost:5173`.

Checks:

```bash
npm run lint
node --test       # unit tests for formatting and chart helpers
npm run build
```

---

## Ports and URLs

| Context | URL |
|---|---|
| API (local development) | `http://localhost:8001` — start with `uv run uvicorn app.main:app --reload --port 8001` |
| API (Docker) | `http://localhost:8001` (Compose maps `8001:8001`) |
| Dashboard (local) | `http://localhost:5173` (`npm run dev`) |
| Dashboard (Docker) | `http://localhost:3002` |
| Swagger UI | `http://localhost:8001/docs` |

The dashboard's Vite dev proxy targets `http://localhost:8001`, so the API
must listen on port 8001 during local development. In Docker the dashboard
and API are same-origin behind nginx, so no proxy port is involved.

---

## Configuration

| Variable | Default | Description |
|---|---|---|
| `DB_HOST` | `localhost` | PostgreSQL host |
| `DB_PORT` | `5432` | PostgreSQL port |
| `DB_NAME` | `sarv` | Core application database used for reports |
| `DB_USERNAME` | `postgres` | Database user shared by both databases |
| `DB_PASSWORD` | empty | Database password |
| `ANALYTICS_DB_NAME` | `sarv_analytics` | Database that stores dashboard accounts |
| `ANALYTICS_SECRET_KEY` | dev default | JWT signing key; set a long random value |
| `ANALYTICS_TOKEN_TTL_MINUTES` | `720` | Access token lifetime (12 hours) |
| `ANALYTICS_CORS_ORIGINS` | `http://localhost:5173` | Comma-separated allowed UI origins |
| `ANALYTICS_QUERY_TIMEOUT_MS` | `30000` | Statement timeout for report queries |
| `REDIS_URL` | `redis://localhost:6379/0` | Redis database used for report caching |
| `ANALYTICS_TOPICS_CACHE_TTL_SECONDS` | `300` | Lifetime of a cached post-topic report |
| `CORE_DB_URL` | unset | Optional full SQLAlchemy URL override |
| `ANALYTICS_DB_URL` | unset | Optional full SQLAlchemy URL override |

The report engine opens transactions with `default_transaction_read_only=on`,
so an accidental write to `sarv` fails at the database level.

The dashboard honors `VITE_API_BASE_URL` to override the API origin; leave it
unset to use same-origin `/api`.

---

## Authentication

Registration bootstraps a single dashboard administrator account. It is open
only while `dashboard_users` is empty and returns `403` afterward. Accounts are
independent of platform users and are stored in `sarv_analytics`.

| Method | Path | Description |
|---|---|---|
| `GET` | `/api/auth/registration-status` | Public bootstrap availability |
| `POST` | `/api/auth/register` | Create the first administrator account |
| `POST` | `/api/auth/login` | Obtain a JWT |
| `GET` | `/api/auth/me` | Return the authenticated account |

Registration and login bodies:

```json
{ "username": "admin", "password": "change-me-123" }
```

- Usernames are normalized to lowercase and must be 3-50 characters from
  `a-z`, `0-9`, `_`, `.`, and `-`.
- Passwords are bcrypt-hashed and limited to 72 bytes.
- Usernames are unique; duplicates return `409`.
- Tokens are HS256 JWTs with `sub`, `username`, `iss`, `iat`, and `exp`.
- Send tokens as `Authorization: Bearer <token>`.
- Missing, invalid, expired, or inactive-account tokens return `401`.

For deployments that need additional dashboard users, add an authenticated
administrator-managed account flow rather than reopening public registration.

All report endpoints require a dashboard token except
`GET /api/analytics/public/topics`, which exposes only the fixed hot-topics
response intended for the main application. The Core Backend protects its
corresponding `/api/topics/hot` endpoint with the normal platform-user JWT.

---

## Report conventions

All time-bucketed report endpoints accept:

- `start_time` and `end_time` — ISO 8601, optional. The default range is the
  last seven days.
- `interval` — optional duration such as `15m`, `1h`, `1d`, or `1w`; default
  `1h`. The post-topic report does not use intervals.
- Ranges are half-open `[start_time, end_time)`.
- `start_time >= end_time` returns `422`.
- More than 1000 buckets returns `422`.
- Naive timestamps are treated as UTC.
- Buckets align to `start_time` through `date_bin` and are zero-filled.
- Hour-of-day reporting uses UTC.

---

## API reference

### `GET /api/analytics/activity`

Active users over time, the active-user KPI, and the busiest UTC hour.

```json
{
  "start_time": "2026-11-19T00:00:00Z",
  "end_time": "2026-11-26T00:00:00Z",
  "interval": "1h",
  "active_users": 412,
  "busiest_hour": { "hour": 18, "event_count": 9120, "active_users": 208 },
  "buckets": [
    { "period_start": "2026-11-19T00:00:00Z", "active_users": 12, "event_count": 340 }
  ]
}
```

`active_users` is the distinct count over the whole range. The last bucket's
value is available in `buckets` for a "current period" KPI.

### `GET /api/analytics/events`

Total events, event counts by type, the trend, and the top six types plus
`OTHER`.

```json
{
  "start_time": "...",
  "end_time": "...",
  "interval": "1h",
  "total_events": 125000,
  "by_type": [
    { "event_type": "VIEW_POST", "count": 80000 },
    { "event_type": "LIKE_POST", "count": 15000 }
  ],
  "top_types": [
    { "event_type": "VIEW_POST", "count": 80000 },
    { "event_type": "OTHER", "count": 500 }
  ],
  "buckets": [
    { "period_start": "...", "counts": { "VIEW_POST": 120, "LIKE_POST": 30 } }
  ]
}
```

All known event types are zero-filled in `by_type`; unknown types coming from
the database are preserved. `top_types` contains at most six event types plus
an `OTHER` bucket.

### `GET /api/analytics/engagement`

Active, new, and returning users over time.

```json
{
  "start_time": "...",
  "end_time": "...",
  "interval": "1d",
  "totals": { "active_users": 300, "new_users": 25, "returning_users": 275 },
  "buckets": [
    {
      "period_start": "...",
      "active_users": 120,
      "new_users": 5,
      "returning_users": 115
    }
  ]
}
```

- Active: distinct event actors, regardless of account status.
- New: accounts created in the range with `status = 'ACTIVE'`.
- Returning: active accounts created before the bucket start.

### `GET /api/analytics/peak-hours`

Event and active-user distribution over the 24 UTC hours.

```json
{
  "start_time": "...",
  "end_time": "...",
  "timezone": "UTC",
  "peak_hour": { "hour": 18, "event_count": 9120, "active_users": 208 },
  "buckets": [
    { "hour": 0, "event_count": 100, "active_users": 12 }
  ]
}
```

All 24 hours are returned zero-filled. Ties break toward the earlier hour.

### `GET /api/analytics/viewing-time`

Average viewing duration overall, by source, and over time. Optional
`source=FEED` or `source=DETAIL`.

```json
{
  "start_time": "...",
  "end_time": "...",
  "interval": "1h",
  "overall": { "average_duration_ms": 4200.5, "samples": 3300 },
  "by_source": {
    "FEED": { "average_duration_ms": 4000.0, "samples": 2500 },
    "DETAIL": { "average_duration_ms": 4800.0, "samples": 800 },
    "UNKNOWN": { "average_duration_ms": null, "samples": 0 }
  },
  "buckets": [
    {
      "period_start": "...",
      "average_duration_ms": 4100.0,
      "samples": 120,
      "by_source": {
        "FEED": { "average_duration_ms": 3900.0, "samples": 90 },
        "DETAIL": { "average_duration_ms": 4700.0, "samples": 30 },
        "UNKNOWN": { "average_duration_ms": null, "samples": 0 }
      }
    }
  ]
}
```

Only `VIEW_POST` events with a valid `metadata.duration_ms` between 1 and
1,800,000 ms are samples. Missing or unknown sources are grouped under
`UNKNOWN`. Bucket averages are weighted by sample count.

### `GET /api/analytics/feed-viewing-time`

Average total visible feed-session duration across `FEED_DWELL` events. Durations
must be between 1 and 1,800,000 ms. Buckets are zero-filled and bucket averages
are based only on sessions in that interval.

```json
{
  "start_time": "...",
  "end_time": "...",
  "interval": "1h",
  "overall": { "average_duration_ms": 18500.0, "samples": 320 },
  "buckets": [
    {
      "period_start": "...",
      "average_duration_ms": 17200.0,
      "samples": 18
    }
  ]
}
```

### `GET /api/analytics/trending-posts`

Non-deleted posts ranked by `likes + comments + views` within the selected range.
`limit` defaults to 10 and accepts 1–50. Ties are broken by newest creation time
and descending post ID. The response includes content excerpts, author identity,
raw counters, and the engagement score.

### `GET /api/analytics/most-active-users`

Users ranked by event count. `limit` defaults to 10 and accepts 1-100.

```json
{
  "start_time": "...",
  "end_time": "...",
  "limit": 100,
  "users": [
    { "user_id": 7, "username": "feri", "display_name": "Feri", "event_count": 900 }
  ]
}
```

### `GET /api/analytics/topics`

Important post terms ranked by aggregate TF-IDF over the selected range.
`limit` defaults to 20 and accepts 1-50. This endpoint does not accept an
`interval`.

```json
{
  "start_time": "...",
  "end_time": "...",
  "limit": 20,
  "post_count": 143,
  "topics": [
    {
      "term": "python",
      "score": 4.2813,
      "document_frequency": 17
    }
  ],
  "summary": "Dominant topics: python, redis."
}
```

Each non-deleted post with non-empty content is one TF-IDF document. Text is
lowercased, tokenized into Unicode words of at least two characters, and
English stop words are removed. A term's `score` is the sum of its per-post
TF-IDF values across the corpus. `document_frequency` is the number of posts
containing the term. `post_count` includes posts whose text becomes empty after
tokenization. Ties are sorted alphabetically.

Responses carry an `X-Cache` header:

- `HIT`: returned from Redis.
- `MISS`: calculated and stored in Redis.
- `BYPASS`: Redis was unavailable; the response was calculated without caching.

### `GET /api/analytics/public/topics`

The fixed report used by the main application's hot-topics rail. It requires no
dashboard token and returns the same `TopicsResponse` shape as `/topics`.

- The limit is always `5`.
- The range is always the seven days ending at the current five-minute cache
  bucket, so all callers share one Redis key during a TTL period.
- Query parameters are ignored; this route cannot request arbitrary ranges or
  larger reports.
- The same Redis cache, `X-Cache` header, metrics, and fail-open behavior apply.

### `GET /health`

Open endpoint that probes both databases. Returns `503` if either is
unavailable.

### `GET /metrics`

Prometheus text exposition. It reports route-level request counts and duration
summaries plus topic-cache `HIT`, `MISS`, and `BYPASS` counters.

---

## Migrations

The analytics database is migrated independently:

```bash
cd intelligence/analytics/analytics-api
uv run alembic upgrade head
```

The initial migration creates only `dashboard_users`. The core `sarv` schema
is managed by the backend and is never modified by this service.

---

## Testing

Tests use the standard library `unittest` and a fake SQLAlchemy session, so no
database is required:

```bash
cd intelligence/analytics/analytics-api
uv run python -m unittest discover -s tests -v
```

Coverage includes:

- registration, login, JWT expiry, inactive accounts
- report authentication requirements
- range, interval, source, and limit validation
- zero-filled buckets and 24-hour distributions
- top-six event grouping with `OTHER`
- grouping viewing time by source and weighted averages
- leaderboard ranking
- TF-IDF ranking, document frequency, empty vocabularies, and limits
- Trending-post ranking, limits, and authentication
- Feed-session viewing-time averages and zero-filled buckets
- Single-administrator registration bootstrap
- Prometheus metric exposition and request/cache counters
- Redis hits, misses, bypass behavior, TTLs, and malformed cached responses
- the public hot-topics route's fixed range and limit, shared cache bucket, and
  access without a dashboard token

`.github/workflows/analytics.yml` runs the suite on changes under
`intelligence/analytics/**`.

---

## Notes

- The default report range is the last seven days. Data outside the selected
  window is excluded, so a range with no events shows empty charts and zero
  KPIs.
- All timestamps and hour-of-day reports are UTC, matching the API.
- Post-topic reports are near-live: cached responses can be up to
  `ANALYTICS_TOPICS_CACHE_TTL_SECONDS` old. Redis downtime never makes the
  endpoint unavailable, and `/health` intentionally does not require Redis.
- `vite preview` and opening `dist/index.html` directly do not proxy `/api`;
  use `npm run dev` for local development.

---

## Implementation status

- Reports: implemented for activity, events, post topics, trending posts,
  engagement, peak hours, post viewing time, feed-session viewing time, and
  most-active users.
- Caching: Redis-backed topic reports with TTL and fail-open behavior.
- Authentication: implemented (single-administrator bootstrap, JWT bearer tokens);
  only the fixed public hot-topics report is anonymous, and the main application
  reaches it through an authenticated Core Backend endpoint.
- Main frontend: the hot-topics right rail uses the fixed public report through
  the Core Backend.
- Observability: `/metrics` plus a Prometheus scrape target.
- Migrations: implemented for dashboard accounts.
- Deployment: Dockerfile and Compose services implemented for both the API
  and the dashboard.
- UI: implemented as the `analytics-ui` React dashboard, including a
  dedicated post-topics page and an overview topic chart.
