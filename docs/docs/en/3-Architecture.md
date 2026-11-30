# System Architecture

This document describes the overall structure and architecture of the system. It first presents the high-level architecture and major system components, then examines the internal structure of each subsystem, their interactions, and the flow of data throughout the platform.

The architecture of this project is based on separation of responsibilities. The core business logic, data management, and API layer are implemented using Java and Spring Boot, while data analysis, content ranking, and intelligent processing are implemented in Python. This separation allows each subsystem to evolve independently while preventing computationally intensive analytical workloads from directly affecting the performance of the core application.

---
## High-Level System Architecture

The system consists of several major components, each responsible for a specific set of tasks.

The Core Backend acts as the entry point for all user requests. User management, content management, interactions, authentication, authorization, and feed generation are all handled through this component.

Alongside the Core Backend, an Intelligence Layer is responsible for intelligent data processing. This layer consists of two independent subsystems. The Recommendation System is responsible for content ranking and personalization, while the Analytics Subsystem processes user behavior data and generates statistical insights.

All structured application data is stored in PostgreSQL. Media files such as images and videos are stored on the local filesystem of the Core Backend (a dedicated directory that is exposed as a volume in the containerized deployment), while only their metadata and references are maintained in the database.

A Monitoring Subsystem collects operational metrics and provides visibility into the runtime behavior of the platform. It is deployed through Docker Compose.

```mermaid
graph TD
    Client(Client / User)
    Frontend(Frontend / React SPA)
    LocalFileStorage[(Local File Storage / uploads directory)]
    Monitoring(Monitoring System)

    subgraph System Boundary
        Backend(Core Backend / Spring Boot)
        Recommender(Recommendation Service / Python)
        Analytics(Analytics API / Python)
        AnalyticsUI(Analytics Dashboard / React)
        Postgres[(PostgreSQL Database)]
    end

    Client -- Browser --> Frontend
    Frontend -- HTTP REST --> Backend
    Backend -- SQL --> Postgres
    Backend -- Binary Read/Write --> LocalFileStorage
    Recommender -- SQL --> Postgres
    Analytics -- SQL read-only --> Postgres
    AnalyticsUI -- HTTP REST --> Analytics

    Backend -- HTTP REST --> Recommender
    Backend -- HTTP REST --> Analytics
    Backend -- Metrics --> Monitoring
```

Solid arrows represent implemented connections.

---
## Communication Between Subsystems

All user requests first enter the Core Backend. The backend is responsible for request validation, authentication, business logic execution, data management, and coordination between other subsystems.

Whenever content ranking is required, the backend sends the necessary information to the Recommendation System and receives ranked results. This communication is performed synchronously because the ranking results are directly required to generate the final response returned to the user.

> **Note:** the integration between the Core Backend and the Recommendation Service is now implemented (`GET /api/feed/recommended` → `GET http://recommendation:8000/feed?user_id=&page=&size=` via `RestClient` with graceful fallback). The sequence diagram below depicts the smart-feed flow.

The Analytics Subsystem is not part of feed generation. User behavior events are recorded during system operation, and the analytics API aggregates them on demand with read-only queries. Its one user-facing integration is the optional hot-topics rail: the Core Backend requests the fixed, Redis-cached report on behalf of an authenticated user. Because that request is independent of the feed and bounded by a short timeout, an Analytics failure degrades only the widget.

The Monitoring Subsystem operates outside the primary request-processing path and continuously collects operational metrics from the various services. See [`monitoring/README.md`](https://github.com/ferigeek/sarv/blob/main/monitoring/README.md) for targets, alerts, and dashboard validation.

![Sequence Diagram](../assets/sequence_diagram.svg)

---
## Core Backend

The Core Backend is the central component of the system and is responsible for executing the primary business logic.

All user requests pass through this subsystem, and all major platform operations are coordinated from here.

The backend is implemented using Spring Boot and follows a layered architecture. Incoming HTTP requests are processed in the presentation layer, where authentication, authorization, validation, and access control are performed. Business logic is executed within the service layer, while data persistence and retrieval are handled through the data access layer.

This separation of concerns improves maintainability and allows individual layers to evolve independently with minimal impact on other parts of the system.

The Core Backend is responsible for user management, profiles, posts, comments, user interactions, follow relationships, feed generation, and communication with external subsystems. Its implementation is documented in detail in [5-Backend.md](./5-Backend.md).

When a user creates a new post, the backend first validates the incoming request. If media files are attached, the files are written to the local filesystem (content-addressed by their SHA-256 hash) and only media metadata is stored in PostgreSQL.
When generating a feed, the backend serves a global chronological feed (`GET /api/feed/chronological`), a followed-user feed (`GET /api/feed/following`), or a personalized feed (`GET /api/feed/recommended`). All use deterministic pagination; the recommended path forwards `page/size` to the Recommendation Service, hydrates via `findAllByIdsFiltered` while preserving rank order, and falls back to chronology on failure. Feed-tab viewing time is recorded through `POST /api/feed/dwell`.

---

## Frontend (Web Client)

The Frontend is the web client of the platform — a React 19 + TypeScript single-page application (Vite, React Router, Tailwind CSS, shadcn/ui primitives) served by nginx and deployed as the `frontend` service in `docker-compose.yaml` (`3000:80`, proxying same-origin `/api/` to the Core Backend). It supports system, light, and dark themes and uses a responsive three-column timeline layout.

Users never call the Core Backend directly in normal use: the browser loads the SPA, which performs login/registration, stores the JWT in `localStorage`, attaches it as `Authorization: Bearer <token>`, and renders feed, posts, profiles, search, and media upload flows. Its implementation is documented in detail in [7-Frontend.md](./7-Frontend.md).

---

## Recommendation System

The Recommendation System is responsible for content personalization and feed ranking and is documented in detail in [6-Recommendation.md](./6-Recommendation.md).

This subsystem is implemented as an independent Python (FastAPI) service and does not manage users or store application data directly. It reads candidate posts directly from the shared PostgreSQL database:

- **Trending posts:** recent posts (last 7 days) with high engagement, ordered by `like_count + view_count` (limit 100)
- **Posts from followings:** recent posts by users the requesting user follows (limit 50)
- **Posts from followers:** recent posts by users that follow the requesting user (limit 50)

Candidates are deduplicated (preserving `trending → following → follower` order). A compact model trained offline on MIND estimates content relevance from the user's liked-post history, and its output is combined with author affinity, followed-author, recency, and popularity signals. Results are sorted by descending score and paginated. `GET /feed?user_id=&page=&size=` (health via `GET /health`) returns `{user_id, posts: [{post_id, score}], page, size, total}` with server-side `score desc` order; see [6-Recommendation.md](./6-Recommendation.md) for model training, scoring weights, and API details.

> **Note on the contract:** the service currently returns both `post_id` and `score`. The intended contract is that the recommendation service returns **only post IDs** to the Core Backend, and the backend hydrates the full post data from the database before responding. Currently the backend ignores `score` except for order and hydrates via `findAllByIdsFiltered` preserving rank order.

The integration with the Core Backend is implemented: `GET /api/feed/recommended` resolves the authenticated user, calls `GET http://recommendation:8000/feed?user_id=&page=&size=` via `RestClient` (`RestClientConfig` with `recommendation.base-url` / `RECOMMENDATION_URL` and 1500 ms timeout), extracts ranked IDs (skipping invalid strings), hydrates, and builds `Page<PostResponse>` with `total` from recommendation. On empty response, timeout, or any exception it logs `WARN` and falls back to a simple chronological feed without interrupting availability (graceful degradation, detailed in [5-Backend.md](./5-Backend.md)). `GET /health` is polled by `docker-compose.yaml` healthcheck.

Since this subsystem does not maintain persistent internal state, multiple instances can be deployed in parallel in the future to distribute processing load and improve scalability.

---
## Analytics Subsystem

The Analytics Subsystem is responsible for processing user behavior data and generating statistical insights for administrators. It is **implemented** as a read-only Python (FastAPI) service that queries `event_logs`/`users`, keeps dashboard accounts in a separate `sarv_analytics` database, and serves a React dashboard — see [8-Analytics.md](./8-Analytics.md).

Unlike the Recommendation System, which participates in feed generation, the Analytics Subsystem normally runs outside user-facing workflows. Its fixed hot-topics report is the exception: the Core Backend proxies it for the sidebar, using the Analytics-owned Redis cache and a bounded HTTP timeout. The main feed does not wait for this report, and Analytics failures do not affect feed availability.

User activities such as content views, likes, comments, and follow actions are recorded during normal system operation in the `event_logs` table. The analytics API aggregates them on demand for the selected time range.

The resulting insights can be used for administrative reporting, user behavior analysis, platform activity monitoring, and evaluation of recommendation algorithms.

Separating analytics from the main application ensures that computationally intensive analytical workloads do not impact the day-to-day experience of platform users while allowing both subsystems to evolve independently.

---
## Monitoring Subsystem

Monitoring is not part of the primary request-processing workflow, but it plays a critical role in operating and maintaining the platform. It is **deployed via Docker Compose** — the backend exposes Actuator `health,metrics,prometheus`, the analytics API exposes `/metrics`, Prometheus scrapes backend, analytics, PostgreSQL, Redis, and recommendation targets (`monitoring/prometheus.yml`), evaluates availability/error/latency alert rules (`monitoring/alert-rules.yml`), and Grafana ships provisioned dashboards (`monitoring/grafana/`).

All major services expose operational metrics describing their runtime behavior. These metrics include request latency, resource utilization, error rates, service availability, and other technical indicators.

Prometheus is responsible for collecting and storing these metrics, while Grafana is used for visualization, analysis, and dashboard creation.

This subsystem provides visibility into system behavior, helps identify performance bottlenecks, and supports troubleshooting and operational analysis. In the event of failures or abnormal behavior, the collected metrics provide valuable information for diagnosis and root-cause investigation.

---

## Data Storage Layer

The system uses two different storage mechanisms.

Structured data such as users, posts, comments, interactions, and social relationships are stored in PostgreSQL. These entities contain well-defined relationships and require transactional guarantees and integrity constraints that are best provided by a relational database system.

Media assets such as images and videos are stored on the **local filesystem** of the Core Backend (object storage is not used in the current implementation). Files are addressed by the SHA-256 hash of their content, which deduplicates identical uploads and keeps the storage simple. Only metadata — size, MIME type, hash, and owner — is maintained in the database.

As a result, each category of data is stored in the environment most suitable for its characteristics, improving both system performance and maintainability.

---

## Implementation Status

| Component | Status |
|-----------|--------|
| Core Backend (users, auth, posts, reactions, follows, media) | Implemented |
| Frontend web client (auth, feed tabs, posts, reactions, profiles, search, media, themes) | Implemented in React — see [7-Frontend.md](./7-Frontend.md) |
| Media storage on local filesystem | Implemented |
| Event logging (`event_logs`) | Implemented — 14 event types incl. `REGISTER`, `QUOTE_POST`, and `FEED_DWELL`; `REQUEST_FEED` with `metadata {feed_type}`; post dwell via `POST /api/posts/{id}/dwell`; feed-session dwell via `POST /api/feed/dwell`; grouped by tab-scoped `session_id` |
| Feed generation (chronological / following / smart feed) | Implemented — `GET /api/feed/chronological`, `GET /api/feed/following`, and `GET /api/feed/recommended` with `Page<PostResponse>` and graceful fallback |
| Recommendation service | Implemented — trending/following/follower candidates, MIND-trained content relevance, author affinity, recency/popularity scoring, cold-start and model-failure fallback |
| Backend ↔ Recommendation integration | Implemented — `RestClient` (`recommendation.base-url` / `RECOMMENDATION_URL`, 1500 ms timeout), `RecommendationClient` → `GET /feed?user_id=&page=&size=`, hydration via `findAllByIdsFiltered`, healthcheck on `GET /health` |
| Analytics subsystem | Implemented — read-only FastAPI service and React dashboard: activity, event breakdown, TF-IDF post topics, engagement, peak hours, viewing time, most-active leaderboard, plus Redis-cached topic reports (see [8-Analytics.md](./8-Analytics.md)) |
| Backend ↔ Analytics integration | Implemented — `GET /api/topics/hot` authenticates a general user, then `AnalyticsClient` requests the fixed five-topic, seven-day report from `GET /api/analytics/public/topics` with a configurable timeout; failures return `502` without affecting feeds |
| Monitoring (Prometheus / Grafana) | Implemented — backend and analytics metrics scraped, dashboards provisioned, alert rules loaded |
| Write integrity | Implemented — account status checked on existing tokens, soft-deleted posts immutable, constrained reactions/counters, transactional registration, owner-scoped media |
| Redis (caching / rate limiting) | Analytics topic caching, 15-second versioned feed-page caching, and fixed-window auth/upload rate limiting; Redis failures fail open |