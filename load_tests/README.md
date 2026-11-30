# Sarv load tests (Locust)

Read-heavy realistic traffic against the Spring backend (`core_backend`,
default `http://localhost:8080`). Each virtual user logs in once with a
pre-seeded account, then loops over feed reads, post views, searches,
profiles, and occasional writes (posts, reactions, follows).

The suite also seeds a follow graph and supports repeatable feed-latency
measurement and analytics snapshots.

## Layout

```text
load_tests/
  locustfile.py              # SarvUser: weighted tasks, Web UI entrypoint
  seed.py                    # idempotent users, posts, and follows -> data/users.csv
  evaluate_feeds.py          # chronological vs recommended latency/engagement proxy
  snapshot_analytics.py      # capture authenticated analytics reports
  src/load_tests/
    config.py                # env overrides (base URL, files, timeouts)
    data.py                  # content/search pools, CSV + Spring Page helpers
  data/                      # generated users.csv (gitignored)
  results/                   # curated benchmark inputs and outputs
```

## Prerequisites

Backend (and Postgres) running:

```bash
docker compose up --build -d postgres core_backend recommendation
```

Install deps (once):

```bash
uv sync
```

The default auth/upload rate limits are intentionally low and apply per client
IP. For an isolated load-test environment, disable them or raise the limits in
the Compose environment before starting the backend:

```dotenv
RATE_LIMIT_ENABLED=false
```

The root Compose file forwards this setting. Do not disable rate limiting on a
production deployment.

## Seed, then run (Web UI)

```bash
uv run python seed.py --users 50 --posts-per-user 10 --follows-per-user 5
uv run locust -f locustfile.py -H http://localhost:8080
```

Open `http://localhost:8089`, set users / spawn rate / host, and start.
Suggested starting points:

| Profile  | Users | Spawn/s | Time  |
|----------|-------|---------|-------|
| Smoke    | 10    | 2       | 2 min |
| Baseline | 100   | 5       | 10 min|
| Soak     | 50    | 2       | 30 min|

`seed.py` is idempotent for users: existing accounts fall back to login. Each
run adds new posts and follows, so reset the database volume before comparing
benchmark runs. To skip post creation:

```bash
uv run python seed.py --users 50 --no-seed-posts
```

## Headless run

```bash
mkdir -p results
uv run locust -f locustfile.py -H http://localhost:8080 \
  --headless -u 30 -r 5 -t 90s \
  --csv results/locust_baseline --only-summary
```

The command writes per-endpoint latency percentiles, request counts, and
failures to CSV. The documented baseline produced 1,636 requests, zero
failures, 65 ms mean latency, 210 ms p95, and 450 ms p99.

## Feed comparison

```bash
uv run python evaluate_feeds.py --users 20 --rounds 10
```

This writes `results/feed_comparison.csv` and `.json`. The JSON includes p50,
p95, p99, observed request rate, historical engagement counters of displayed
posts, and possible chronological fallback detection. Do not run it during a
Locust benchmark because concurrent load changes the measurements.

## Analytics snapshot

After the analytics dashboard administrator exists:

```bash
ANALYTICS_ADMIN_PASSWORD=... uv run python snapshot_analytics.py
```

The output captures activity, event, engagement, peak-hour, viewing-time,
trending-post, active-user, and topic reports used in the evaluation docs.

## Configuration (env vars)

| Var                   | Default                  | Meaning                          |
|-----------------------|--------------------------|----------------------------------|
| `SARV_BASE_URL`       | `http://localhost:8080`  | Backend base URL                 |
| `SARV_USERS_FILE`     | `data/users.csv`         | Seeded credentials               |
| `SARV_SEED_PASSWORD`  | `Password123!`           | Password for seeded users        |
| `SARV_USERNAME` / `SARV_PASSWORD` | empty        | Single-user fallback if no CSV   |
| `SARV_PAGE_SIZE`      | `20`                     | Feed page size                   |
| `SARV_REQUEST_TIMEOUT`| `10`                     | Seed HTTP timeout (seconds)      |

Without `data/users.csv` and without `SARV_USERNAME`, each VU
self-registers one ephemeral `lt-auto-*` user so smoke runs still work.

## Traffic mix (`SarvUser`)

~90% reads / ~10% writes:

* 25 chronological feed, 15 following feed, 20 recommended feed
  (fans out to recommendation)
* 15 post detail + comments, 10 search, 10 profile + user posts
* 5 create post/comment/repost, 3 reaction, 2 follow

`404` on random ids and `409` on duplicate follow/reaction are treated
as benign. Non-200 recommendation responses (`500/503`, e.g. timeout)
are recorded as failures so saturation is visible in the UI.

The backend may silently fall back to chronology after a recommendation
failure while still returning HTTP 200. The feed comparison script records
pages identical to chronology as a possible fallback signal.

Media upload and direct `recommendation:8000` calls are out of scope.

## Cleanup

Seeded users are prefixed `lt-`. To remove them after a run:

```sql
DELETE FROM users WHERE username LIKE 'lt-%';
```

Never run load tests against a production database.
