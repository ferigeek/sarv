# Feed Comparison

This evaluation compares the chronological and personalized feeds required by the project. It reports observed latency, throughput, historical engagement signals of displayed posts, offline ranking quality, and the limits of those measurements.

## Method

- **Date:** 30 November 2026
- **Environment:** existing Docker Compose stack on one local Linux host
- **Backend:** Spring Boot, PostgreSQL 18, Redis, Python recommendation service
- **Page size:** 20
- **Clients:** 20 seeded accounts
- **Rounds:** 10 per account, with feed order shuffled
- **Requests:** 200 chronological and 200 recommended requests
- **Tool:** [`load_tests/evaluate_feeds.py`](https://github.com/ferigeek/sarv/blob/main/load_tests/evaluate_feeds.py)

The script records successful responses, latency, a possible-fallback indicator, and mean historical interaction counters for the posts shown. Its raw CSV and JSON output are stored under `load_tests/results/`.

The dataset contained 50 seeded load-test users, 500 seeded posts, 250 seeded follow relationships, and data produced by the live end-to-end tests. The analytics snapshot from the same evaluation session covered 64 active users and 569 posts containing text.

## Observed latency

| Metric | Chronological | Recommended |
|---|---:|---:|
| Requests | 200 | 200 |
| Errors | 0 | 0 |
| Mean | 16.6 ms | 68.6 ms |
| p50 | 14.5 ms | 65.6 ms |
| p95 | 29.3 ms | 114.7 ms |
| p99 | 46.9 ms | 144.9 ms |
| Maximum | 76.8 ms | 196.6 ms |
| Observed sequential request rate | 60.2 req/s | 14.6 req/s |

```mermaid
xychart-beta
    title "Feed latency (milliseconds)"
    x-axis ["p50", "p95", "p99"]
    y-axis "Latency (ms)" 0 --> 160
    bar [14.5, 29.3, 46.9]
    bar [65.6, 114.7, 144.9]
```

The recommended feed is slower because it performs candidate selection, behavior-history reads, content-model inference, ranking, and hydration. Under the 30-user Locust run, chronological requests averaged 49 ms and recommended requests averaged 154 ms, while both remained error-free.

None of the 200 recommended pages matched the chronological page, so the sample did not expose recommendation fallback. A matching page is only a possible-fallback signal and is not treated as definitive.

## Engagement signals of displayed posts

Mean **historical** counters across the 20 posts displayed per response:

| Signal | Chronological | Recommended |
|---|---:|---:|
| Likes | 0.000 | 0.064 |
| Comments | 0.050 | 0.091 |
| Views | 113.077 | 99.115 |
| Combined | 113.127 | 99.270 |

These are characteristics of the posts selected, **not proof that users will engage more**. The evaluation dataset was generated for testing, and the same users did not experience both feeds under controlled conditions. The result therefore does not establish a causal engagement improvement.

A genuine online engagement comparison needs a counterbalanced user study or production A/B test measuring likes, replies, dwell time, and feed abandonment per feed assignment.

## Offline recommendation quality

The trained MIND content model was evaluated separately on 4,514 held-out impressions:

| Ranker | nDCG@10 | MRR@10 |
|---|---:|---:|
| Content model | 0.3563 | 0.3041 |
| Cosine similarity | 0.3554 | 0.3035 |
| Popularity baseline | 0.3298 | 0.2705 |

The content model improves nDCG@10 over popularity by 2.65 percentage points. MIND contains news clicks rather than Sarv likes or follow behavior, so these numbers validate content relevance only; Sarv social features remain deterministic.

## Interpretation

- The chronological feed is the faster baseline.
- The recommended feed adds personalization latency while remaining within a usable local-stack envelope.
- Recommendation ranking uses recency, popularity, follow state, author affinity, and learned content relevance.
- The synthetic evaluation cannot demonstrate real engagement gains.
- The system degrades to chronological results when the recommendation service is unavailable or returns no candidates.

## Reproduction

```bash
cd load_tests
uv run python seed.py --users 50 --posts-per-user 10 --follows-per-user 5
uv run python evaluate_feeds.py --users 20 --rounds 10
```

Reset the database volume first if a clean comparison dataset is required. Do not compare runs made with different data sizes or concurrent load.
