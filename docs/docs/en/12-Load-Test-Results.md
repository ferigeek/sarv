# Load Test Results

This report documents a local load test of the Sarv backend and its recommendation path using Locust.

## Workload

- Date: 30 November 2026
- Tool: Locust 2.46.6
- Target: Docker Compose backend at `http://localhost:8080`
- Users: 30, spawned at 5 users/second
- Duration: 90 seconds
- Think time: 1–3 seconds per simulated user
- Traffic: approximately 90% reads and 10% writes
- Dataset: 50 seeded users, 500 seeded posts, 250 follows, plus live-test data
- Rate limiting: disabled only for the isolated load-test run

Command:

```bash
cd load_tests
uv run python seed.py --users 50 --posts-per-user 10 --follows-per-user 5
uv run locust -f locustfile.py -H http://localhost:8080 \
  --headless -u 30 -r 5 -t 90s \
  --csv results/locust_baseline --only-summary
```

## Aggregate result

| Metric | Result |
|---|---:|
| Requests | 1,636 |
| Failures | 0 |
| Error rate | 0.00% |
| Mean latency | 65 ms |
| Median | 37 ms |
| p95 | 210 ms |
| p99 | 450 ms |
| Maximum | 940 ms |
| Observed request throughput | 18.34 req/s |

```mermaid
xychart-beta
    title "Aggregated response time"
    x-axis ["median", "p95", "p99", "max"]
    y-axis "Milliseconds" 0 --> 1000
    bar [37, 210, 450, 940]
```

The run produced no request failures or exceptions. Think time and BCrypt login work explain why 30 simulated users produce a modest aggregate request rate.

## Endpoint results

| Endpoint | Requests | Mean | p95 | p99 | Failures |
|---|---:|---:|---:|---:|---:|
| Chronological feed | 340 | 49 ms | 120 ms | 170 ms | 0 |
| Following feed | 179 | 56 ms | 140 ms | 190 ms | 0 |
| Recommended feed | 236 | 154 ms | 330 ms | 430 ms | 0 |
| Post detail | 190 | 37 ms | 100 ms | 210 ms | 0 |
| Comments | 190 | 31 ms | 91 ms | 130 ms | 0 |
| Create post/comment/repost | 63 | 42 ms | 120 ms | 140 ms | 0 |
| Search | 106 | 34 ms | 110 ms | 190 ms | 0 |
| Profile/posts | 222 | 25 ms | 70 ms | 99 ms | 0 |
| Reactions | 33 | 39 ms | 100 ms | 110 ms | 0 |
| Follows | 17 | 34 ms | 99 ms | 99 ms | 0 |
| Login | 30 | 523 ms | 920 ms | 940 ms | 0 |

The recommended feed is the dominant application bottleneck, averaging roughly three times the chronological feed latency. Its request path includes candidate selection, history reads, content-model inference, social scoring, hydration, view updates, and event logging. Login is slower but occurs once per simulated user.

## Optimizations already present

- Flyway indexes for feed ordering, author timelines, reactions, comments, reposts, and event-log access.
- Redis page-ID caching for chronological and following feeds with version-based invalidation and fail-open behavior.
- Denormalized post counters to avoid aggregate joins when rendering.
- Bounded pagination and page sizes.
- Bulk view-counter updates for feed hydration.
- Bounded, asynchronous behavior-event logging.
- Recommendation and analytics HTTP timeouts with fallback behavior.
- Read-only analytics connections with statement timeouts.

These results represent the system **after** those optimizations. They are not a controlled before/after benchmark, so this report does not claim a specific speed-up percentage from caching or indexing.

## Bottleneck analysis

1. **Recommendation computation:** candidate generation and ranking happen before hydration and are the largest contributor to the recommended-feed gap.
2. **Hydration and view updates:** cached feeds still load post rows and update view counters.
3. **BCrypt login:** intentionally expensive and visible during worker startup.
4. **Wildcard search:** `%term%` search cannot use a normal B-tree index efficiently. The seeded dataset was too small to make this dominant.
5. **Analytics scans:** not included in this load test; they read event ranges separately.

## Operational telemetry

The provisioned PostgreSQL dashboard recorded the database query and connection impact during the same session:

![PostgreSQL Grafana dashboard](../assets/evaluation/grafana-postgres.png)

The spikes align with seeding, feed comparison, and the Locust run. No deadlocks or conflicts occurred. Other provisioned dashboards cover JVM, Redis, and FastAPI metrics.

## Follow-up measurements

The next meaningful performance work should measure, rather than assume:

- recommendation database connection pooling and candidate-query timings;
- whether recommendation results can be cached safely for a short TTL;
- query plans for wildcard search and time-range analytics;
- asynchronous or batched view-count updates under sustained concurrency;
- a longer soak test with a larger follow graph and event history.

## Limitations

- Single host, no CPU or memory pressure controls, and all services share resources.
- Synthetic traffic and content.
- Only 30 concurrent users and 90 seconds.
- No network latency injection.
- Rate limiting was disabled for the measured run.
- The medium dataset is suitable for relative observations, not capacity planning.
- Raw Locust statistics are retained in [locust_baseline_stats.csv](../assets/evaluation/locust_baseline_stats.csv).
