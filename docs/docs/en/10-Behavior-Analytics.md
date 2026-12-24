# Behavior Analytics

This page reports observed platform activity from the demonstration dataset. It is a result report, not an API reference; the service implementation is documented separately in [Analytics](8-Analytics.md).

![Sarv analytics dashboard](../assets/evaluation/analytics-dashboard.png)

## Dataset and method

- Snapshot date: 30 November 2026
- Source: the local full-stack deployment with seeded users, posts, follows, browser tests, and a 90-second Locust run
- Time range: the default trailing seven days
- Active users: 64
- Events: 3,171
- Posts with analyzable text: 569
- Domain: UTC

The dataset was created for testing. Its absolute numbers describe this run, not production traffic.

## Activity and engagement

| Indicator | Result |
|---|---:|
| Distinct active users | 64 |
| New users in the range | 64 |
| Returning users | 0 |
| Total events | 3,171 |
| Busiest UTC hour | 12:00 |
| Events in the busiest hour | 2,833 |
| Active users in the busiest hour | 55 |

All accounts were created during the snapshot window, so the returning-user count is necessarily zero. Because the data was produced during one working session, the peak-hour result is also a property of the test schedule rather than a human daily-rhythm finding.

### Event distribution

| Event | Count | Share |
|---|---:|---:|
| Feed requests | 1,636 | 51.6% |
| Post creation | 538 | 17.0% |
| Post views | 350 | 11.0% |
| Follows | 257 | 8.1% |
| Logins | 151 | 4.8% |
| Registrations | 64 | 2.0% |
| Profile views | 61 | 1.9% |
| Comments | 36 | 1.1% |
| Likes | 22 | 0.7% |
| Feed dwell reports | 21 | 0.7% |
| Dislikes | 19 | 0.6% |
| Reposts | 16 | 0.5% |

Feed reads dominate, which is consistent with the seeded workload and the Locust traffic mix. Writing, reacting, and following are intentionally less frequent.

## Viewing time

| Measurement | Samples | Average |
|---|---:|---:|
| Visible post dwell | 148 | 9.24 seconds |
| Feed-sourced post dwell | 145 | 9.34 seconds |
| Detail-sourced post dwell | 3 | 4.60 seconds |
| Whole feed-session dwell | 21 | 9.31 seconds |

The browser reports visible time only, pauses while the tab is hidden, caps values at 30 minutes, and submits best-effort telemetry. The mean excludes missing or invalid samples rather than treating them as zero.

## Most active users

| User | Events |
|---|---:|
| Mashti | 224 |
| lt-0000 | 114 |
| lt-0003 | 114 |
| lt-0004 | 112 |
| lt-0002 | 111 |

This identifies actors who generated the most log rows in the range. A high count can reflect load-testing activity and does not by itself imply social influence.

## Trending posts

Trending posts are selected from posts **created within the range** and ranked by their lifetime `likes + comments + views` counters. Top results in this snapshot:

| Post | Author | Combined counters |
|---|---|---:|
| 525 | lt-0049 | 396 |
| 526 | lt-0049 | 393 |
| 527 | lt-0049 | 386 |
| 524 | lt-0049 | 361 |
| 523 | lt-0049 | 357 |

The concentration on one seeded author shows how a synthetic corpus can bias a leaderboard. It is not evidence that one account organically dominated user attention.

## Observations and limitations

- The analytics service reads the same PostgreSQL data as the core backend through a read-only transaction.
- The dashboard exposes loading, empty, retry, and stale-error states instead of hiding unavailable reports.
- Topic responses can be cached for up to five minutes; the remaining reports are computed on request.
- Absolute activity and peak-hour claims from this dataset should not be generalized.
- A production evaluation needs a longer observation window, real users, and separation of seeded traffic from organic traffic.
- The optional user-relationship graph was not implemented and is not required by the project.
