# Final Report

## Abstract

Sarv is a scalable social-media platform with chronological and personalized feeds, behavior analytics, monitoring, and a web client. It demonstrates an end-to-end system that combines Spring Boot, PostgreSQL, Redis, FastAPI, machine learning, React, Docker, and observability. The final system supports user accounts, social publishing, reactions, follows, pagination, feed dwell, intelligent ranking, analytics reports, and reproducible evaluation.

## Delivered system

![Sarv web feed with personalized content and hot topics](../assets/evaluation/web-feed.png)

| Component | Technology | Responsibility |
|---|---|---|
| Core backend | Java 25, Spring Boot | Authentication, users, posts, media, reactions, follows, feeds, events |
| Recommendation | Python, FastAPI, scikit-learn | Candidate generation, content model, social ranking |
| Analytics API | Python, FastAPI | Behavior, engagement, topics, viewing-time reports |
| Analytics dashboard | React, Ant Design | Administrator reporting UI |
| Web client | React, TypeScript, Vite, shadcn/ui | End-user social experience |
| Data stores | PostgreSQL, Redis | Durable data, feed/report caching, rate limits |
| Operations | Prometheus, Grafana, Locust | Metrics, dashboards, alerts, load testing |
| Documentation | MkDocs | Bilingual implementation and evaluation site |

```mermaid
flowchart LR
    Client[Web client] --> Backend[Core backend]
    Backend --> DB[(PostgreSQL)]
    Backend --> Redis[(Redis)]
    Backend --> Rec[Recommendation service]
    Backend --> Analytics[Analytics API]
    Rec --> DB
    Analytics --> DB
    Analytics --> Redis
    Dashboard[Analytics dashboard] --> Analytics
    Prometheus --> Backend
    Prometheus --> Rec
    Prometheus --> Analytics
    Prometheus --> Exporters[DB and Redis exporters]
    Grafana --> Prometheus
```

## Stage completion

| Project stage | Delivered evidence |
|---|---|
| 1. Requirements | [Requirements](2-Requirements.md) with use cases and flow diagrams |
| 2. Database and API design | [Database](4-Database.md), [Backend API](5-Backend.md), current PlantUML ERD, verified Postman collection |
| 3. Project setup | Runnable Compose stack, Dockerfiles, README, full-stack CI |
| 4. User system | BCrypt registration/login, JWT authentication, protected API and browser flows |
| 5. Social features | Posts/media, reactions, follows, validation, errors, and Postman workflow coverage |
| 6. Chronological feed | Chronological and followed-user feeds with pagination, indexes, and caching |
| 7. Behavior logging | Central event logging for authentication, feeds, posts, profiles, reactions, follows, and dwell |
| 8. Intelligent feed | Personalized feed, MIND model, graceful fallback, and [Feed Comparison](9-Feed-Evaluation.md) |
| 9. Behavior analytics | Analytics API/dashboard and [Behavior Analytics](10-Behavior-Analytics.md) |
| 10. Content analysis | TF-IDF report and [Topic Analysis](11-Topic-Analysis.md) |
| 11. Analytics dashboard | Responsive dashboard screenshot and source, plus provisioned Grafana dashboards |
| 12. Load testing | Locust workload and [Load Test Results](12-Load-Test-Results.md) |
| 13. Final delivery | This report, maintained README, bilingual GitHub Pages documentation, diagrams, and demo-ready stack |

## Requirements coverage

- **Accounts and security:** registration, login, BCrypt password hashing, JWT authentication, account-state checks, profile management, validation, and rate limiting.
- **Social content:** text/media posts, comments, quotes, reposts, edit/delete ownership checks, likes, dislikes, follows, search, and pagination.
- **Feeds:** chronological, followed-user, and personalized feeds with graceful recommendation fallback.
- **Behavior data:** centralized logging for authentication, feeds, posts, profiles, reactions, follows, creation, and dwell.
- **Recommendation:** recent candidates, recency, popularity, follow state, author affinity, learned content relevance, and deterministic ordering.
- **Analytics:** active users, engagement, event distribution, peak hours, viewing time, trending posts, active users, and TF-IDF topics.
- **Operations:** health checks, structured errors, Prometheus metrics, Grafana dashboards, alerts, caching, and indexes.
- **Responsive client:** desktop/mobile layouts, accessible controls, light/dark themes, RTL content, and real browser coverage.

## Feed ranking design

The recommendation service reads candidates from the seven-day trending, followed-author, and follower pools. It removes duplicates and deleted/non-normal posts, then scores each candidate:

```text
0.40 × learned content relevance
+ 0.15 × author affinity
+ 0.15 × followed-author signal
+ 0.15 × recency
+ 0.15 × popularity
```

Content relevance comes from a logistic-regression model over TF-IDF similarity features trained on MIND. The remaining signals use Sarv's own follows, reactions, and event logs. Ties are deterministic. The core backend hydrates ranked IDs, preserves order, records views, and falls back to chronology on failure or an empty result.

## Evaluation summary

### Feed comparison

| Metric | Chronological | Recommended |
|---|---:|---:|
| p50 | 14.5 ms | 65.6 ms |
| p95 | 29.3 ms | 114.7 ms |
| p99 | 46.9 ms | 144.9 ms |
| Errors | 0 | 0 |

The recommendation path adds measurable latency in exchange for personalization. The documentation reports engagement proxies but does not claim a causal engagement gain from synthetic data. Full details: [Feed Comparison](9-Feed-Evaluation.md).

### Offline model quality

The MIND content model achieved nDCG@10 **0.3563** and MRR@10 **0.3041**, compared with **0.3298** and **0.2705** for a popularity baseline. This validates content relevance on held-out news clicks, not Sarv engagement.

### Behavior and topic analysis

The evaluation snapshot contained 64 active users, 3,171 events, 569 text posts, and a 9.24-second average visible post dwell. TF-IDF identified feed, testing, and project-related terms; repeated seed content is a documented limitation. See [Behavior Analytics](10-Behavior-Analytics.md) and [Topic Analysis](11-Topic-Analysis.md).

### Load test

A 90-second run with 30 simulated users produced 1,636 requests, zero failures, a 65 ms mean, 210 ms p95, and 450 ms p99. Recommended feeds were approximately three times slower than chronological feeds but remained functional. See [Load Test Results](12-Load-Test-Results.md).

## Testing and reliability

- Backend unit, controller, integration, security, Redis-failure, and PostgreSQL Testcontainers tests.
- Recommendation model, scoring, API, and fallback tests.
- Analytics report, cache, validation, authentication, and metrics tests.
- Frontend unit/component tests plus mocked and real-stack browser suites.
- Direct live API test and a real browser register → publish → react workflow.
- Clean Compose startup smoke workflow.
- Graceful degradation for recommendation, analytics, and Redis failures.
- Media owner isolation, per-owner metadata uniqueness, atomic file writes, and transactional events.

## Limitations

- Feed engagement was not proven with a controlled human user study.
- MIND is English news data and transfers imperfectly to social posts.
- Social recommendation weights are deterministic rather than learned from Sarv interactions.
- The recommender has no service-level authentication and uses the shared application database role.
- Recommendation requests open database connections without pooling.
- Media is stored on a single local volume, limiting straightforward multi-replica deployment.
- Enterprise concerns such as TLS termination, secret management, backups, Alertmanager delivery, and horizontal scaling are outside the delivered scope.
- Analytics data in the evaluation was generated rather than organic.

## Future work

1. Run a counterbalanced user study or production A/B test for feed engagement.
2. Learn social weights from Sarv event history.
3. Add connection pooling and short-lived recommendation caching.
4. Add Alertmanager delivery, tracing, and centralized logs.
5. Move media to shared object storage.
6. Add trigram/full-text search and time-range analytics indexes after measured plans.
7. Implement a durable event outbox for stronger analytics guarantees.

## Conclusion

Sarv meets the project's functional stages in a coherent, tested, containerized system. It demonstrates feed engineering, an actual machine-learning ranking model, analytics, monitoring, a responsive client, and reproducible evaluation. The documentation clearly separates measured facts from synthetic-data limitations.

The API workflows are available as a [Postman collection](../assets/postman/Sarv.postman_collection.json), and the live system runs with:

```bash
docker compose up --build
```
