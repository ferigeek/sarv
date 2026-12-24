# Core Backend

This document describes the implementation of the Core Backend service, which is the entry point for all user requests and the executor of the platform's primary business logic.

It covers the technology stack, project structure, API reference, authentication, media storage, event logging, error handling, configuration, and testing. It reflects the **current state of the implementation**; parts that are designed but not yet built are listed at the end under [Implementation Status](#implementation-status).

---

## Overview

The Core Backend is a server-side application written in Java with Spring Boot. It is responsible for:

- User management, profiles, and authentication
- Posts and user interactions (reactions, comments, reposts, quotes, follows)
- Media upload and serving
- Recording user behavior events for analytics and recommendation purposes
- Communication with the Recommendation Service (feed ranking with graceful degradation)

All requests are served through a REST API and secured with JWT-based authentication.

---

## Technology Stack

| Concern | Technology |
|---------|------------|
| Language / Runtime | Java 25 |
| Framework | Spring Boot 4.1 (MVC, Data JPA, Security, Validation, AOP) |
| Database | PostgreSQL, accessed via Spring Data JPA / Hibernate |
| Migrations | Flyway (`spring-boot-starter-flyway`) |
| Authentication | JWT (JJWT 0.13), BCrypt password hashing |
| API Documentation | springdoc-openapi (Swagger UI) |
| Media Storage | Local filesystem (`LocalStorageService`) |
| Utility | Lombok |
| Tests | JUnit 5, MockMvc, Testcontainers Postgres |

---

## Project Structure

The backend follows a layered architecture. The source root is `backend/src/main/java/com/github/ferigeek/sarv/`:

```
controller/   REST endpoints (Auth, User, Follow, Post, Reaction, Media, Feed, Topic)
service/      Business logic (Auth, User, Follow, Post, Reaction, Media, Feed,
              CustomUserDetails, LocalStorage, ObjectStorage interface)
repository/   Spring Data JPA repositories
entity/       JPA entities (User, Post, Media, Follow, Reaction, EventLog)
entity/type/  Enums (PostCategory, EventType, Gender, UserStatus)
dto/          request/ and response/ data transfer objects
security/     SecurityConfig, JwtUtil, JwtAuthFilter, OpenApiConfig
exception/    Custom exceptions + GlobalExceptionHandler
client/       RecommendationClient + AnalyticsClient (feed ranking and hot topics)
config/       RestClientConfig (recommendation and analytics HTTP clients)
```

Incoming HTTP requests are handled in the controller layer, where authentication, validation, and access control happen. Business logic lives in the service layer, and persistence is handled through the repository layer.

---

## API Reference

An executable [Postman collection](../assets/postman/Sarv.postman_collection.json), including local variables and token capture, is included with the documentation. Runtime OpenAPI JSON is available from `/v3/api-docs`, with Swagger UI at `/swagger-ui.html`.

All endpoints are prefixed with `/api`. Except where marked **public**, every endpoint requires an `Authorization: Bearer <token>` header. Missing or rejected JWTs are stopped by Spring Security with `403` and an empty body; invalid login credentials return `401`. The primary consumer is the Frontend web client (see [7-Frontend.md](./7-Frontend.md)), which calls these endpoints same-origin via its `/api` proxy.

### Authentication (`/api/auth`)

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/api/auth/register` | public | Registers a new user and returns the created profile together with a JWT token |
| POST | `/api/auth/login` | public | Authenticates the user and returns `{"token": "<jwt>"}` |

Registration request fields: `username` (≥2 chars), `password` (8–50 chars), `confirmPassword` (must match `password`), `email`, `displayName` (≥2 chars), `gender` (`MALE`, `FEMALE`, `RATHER_NOT_TO_SAY`). Duplicate usernames are rejected with `409 Conflict`. A `LOGIN` event is logged on every successful login; registration performs an automatic login and therefore produces a `LOGIN` event, plus a `REGISTER` event of its own.

### Users & Profiles (`/api/users`)

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/users/{userId}` | bearer | Returns the profile of a user; logs `VIEW_PROFILE` |
| GET | `/api/users/me` | bearer | Returns the profile of the authenticated user; logs `VIEW_PROFILE` |
| GET | `/api/users/me/summary` | bearer | Returns the id, username, display name and avatar id of the authenticated user (`UserSummaryResponse`); does not log `VIEW_PROFILE`, so the session user can be fetched without polluting profile-view analytics |
| PUT | `/api/users/me` | bearer | Updates the authenticated user's profile |
| GET | `/api/users?query=` | bearer | Searches users by username or display name (case-insensitive, partial match), paginated |
| GET | `/api/users/{userId}/posts` | bearer | Paginated posts of a user, newest first (`size=10, sort=createdAt,DESC`); empty page for unknown users |
| GET | `/api/users/{userId}/reacted-posts?filter=` | bearer | Paginated posts the user reacted to, newest reactions first; `filter` is `ALL` (default), `LIKE`, or `DISLIKE`; client `sort` is ignored; soft-deleted posts excluded |
| GET | `/api/users/{userId}/stats` | bearer | Follower and following counts (`{userId, followerCount, followingCount}`), served separately from the profile so count computation never blocks profile rendering |

Profile update fields: `displayName` (required, ≥2 chars), `bio` (optional), `location` (optional), `gender` (required), `profilePictureId` (optional media id). `PUT` semantics are used: fields sent as `null` or blank are cleared, except `displayName` and `gender` which are mandatory.

### Follows (`/api/users/{userId}/followers`)

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/users/{userId}/followers` | bearer | Paginated list of the user's followers |
| GET | `/api/users/{userId}/following` | bearer | Paginated list of the users the user follows |
| GET | `/api/users/{userId}/followers/status` | bearer | Returns `{"following": true|false}` for the authenticated caller and target user |
| POST | `/api/users/{userId}/followers` | bearer | Follows the user; `201 Created`; logs `FOLLOW_USER` |
| DELETE | `/api/users/{userId}/followers` | bearer | Unfollows the user; `204 No Content`; logs `UNFOLLOW_USER` |

Self-following is prevented by a database check constraint.

### Posts (`/api/posts`)

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/posts/{postId}` | bearer | Returns a visible post and atomically increments `view_count`; logs `VIEW_POST` (accepts optional `X-Session-Id`, stored on the event row; malformed UUID is rejected with `400`) |
| GET | `/api/posts/{postId}/preview` | bearer | Returns a visible post without incrementing views or recording an event; used for quoted/reposted previews |
| POST | `/api/posts/{postId}/dwell` | bearer | Reports visible time on the post; `204 No Content`, never increments `view_count`; logs `VIEW_POST` with `metadata {duration_ms, source}` |
| GET | `/api/posts/{postId}/author` | bearer | Returns the author's id, username, display name and avatar id (`UserSummaryResponse`); does not log `VIEW_PROFILE`, so feed card headers don't pollute profile-view analytics |
| GET | `/api/posts/search?query=` | bearer | Searches post text (case-insensitive, partial match), paginated; blank `query` is rejected with `400`; default `size=10, sort=createdAt,DESC` |
| POST | `/api/posts` | bearer | Creates a post; `201 Created` with a `Location` header; logs `CREATE_POST` |
| GET | `/api/posts/{postId}/comments?sortBy=` | bearer | Paginated comments of a post; `sortBy` is `NEWEST` (default, `createdAt DESC`) or `MOST_LIKED` (`likeCount DESC`); client `sort` is ignored |
| PUT | `/api/posts/{postId}` | bearer | Updates the post's content/media; owner only (`403` otherwise) |
| DELETE | `/api/posts/{postId}` | bearer | Soft-deletes the post; owner only |

A post is created from: `postCategory`, `content` (max 280 chars), `mediaId`, `parentId`, `repostOfId`. The category determines which fields are valid:

| Category | Content/Media | `parentId` | `repostOfId` |
|----------|---------------|------------|--------------|
| NORMAL | at least one required | forbidden | forbidden |
| COMMENT | at least one required | required | optional (quote-style comment) |
| QUOTE | at least one required | forbidden | required |
| REPOST | both forbidden | forbidden | required |

Invalid combinations are rejected with `400 Bad Request` (`PostNotValidException`). Creating a `COMMENT` atomically increments the parent post's `comment_count`. Post update uses `PUT` semantics so that a field can be explicitly cleared with `null`. Deleting a post sets `deleted_at` while preserving the required author reference; deleted posts are excluded from reads and feeds (soft delete).

### Reactions (`/api/posts/{postId}/reactions`)

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/api/posts/{postId}/reactions` | bearer | Adds or changes the caller's reaction (`reactionType`: `1` = like, `-1` = dislike); logs `LIKE_POST` for likes and `DISLIKE_POST` for dislikes |
| GET | `/api/posts/{postId}/reactions` | bearer | Returns like/dislike counts and the caller's current reaction (`0` = none) |
| DELETE | `/api/posts/{postId}/reactions` | bearer | Removes the caller's reaction; `204 No Content` |

A user can have at most one reaction per post (unique constraint on `post_id + user_id`). Adding a reaction of the opposite type switches it, and the post's `like_count` / `dislike_count` counters are adjusted accordingly. Likes record a `LIKE_POST` event and dislikes a `DISLIKE_POST` event; removing a reaction is not logged.

### Feed (`/api/feed`)

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/feed/chronological` | bearer | Global chronological feed — `deletedAt IS NULL` ordered `createdAt DESC, id DESC`. Default `page=0,size=20`; client `sort` is ignored |
| GET | `/api/feed/following` | bearer | Posts from accounts the authenticated user follows, ordered `createdAt DESC, id DESC`; paginated and logs `feed_type=following` |
| GET | `/api/feed/recommended` | bearer | Personalized ranked feed — forwards `page/size` to `GET http://recommendation:8000/feed?user_id=&page=&size=` ( `RecommendationClient`, `RestClientConfig` timeout 1500 ms), `score desc` order, **ignores any `sort` param** (sanitized to unsorted `PageRequest`), graceful fallback to chronological on empty/timeout/5xx |
| POST | `/api/feed/dwell` | bearer | Records total visible feed-session time (`durationMs` 1–1,800,000, `feedType`, optional session ID) as `FEED_DWELL`; `204 No Content` |

All feed endpoints require `Authorization: Bearer <token>`. The three GET endpoints return `Page<PostResponse>` with the same shape:

```json
{
  "content": [
    {
      "id": 1,
      "userId": 10,
      "postCategory": "NORMAL",
      "content": "hello world",
      "createdAt": "2026-09-02T10:00:00+00:00",
      "updatedAt": "2026-09-02T10:00:00+00:00",
      "mediaId": 5,
      "repostOfId": null,
      "parentId": null,
      "viewCount": 5,
      "likeCount": 2,
      "dislikeCount": 1,
      "commentCount": 0
    }
  ],
  "page": { "size": 20, "number": 0, "totalElements": 100, "totalPages": 5 }
}
```

**Request:**
`GET /api/feed/chronological?page=0&size=20`, `GET /api/feed/following?page=0&size=20`, and `GET /api/feed/recommended?page=1&size=10` (`sort` is ignored on all three; ordering is always server-side). Empty feed returns `content: []` with `totalElements: 0`.

**Business rules:**
- Soft-delete filter — `findChronologicalFeed`, `findFollowingFeed`, and `findAllByIdsFiltered` filter `deletedAt IS NULL`.
- View counting — every post served from either feed endpoint gets one view via an atomic bulk increment (`incrementViewCounts`), and the returned `PostResponse` already reflects it; deleted/missing hydrated posts are excluded from the increment.
- Rank-order preservation — recommended hydrates via `findAllByIdsFiltered` and reorders in-memory to preserve `score desc` order; invalid `post_id` strings are skipped, deleted/missing posts are dropped but `total` still reflects recommendation `total` (may cause pagination holes on last page).
- Pagination — global and following feeds use their DB count; recommended `total` = recommendation `total` before filtering (fallback to `content.size()` if legacy).
- Cache — global/following page IDs are cached under a version key for 15 seconds (`feed.cache.ttl-seconds`). Hydration and per-request view recording still occur. Redis unavailability bypasses the cache. Metrics: `sarv_feed_cache_total{result=hit|miss|error}`.
- Feed-session telemetry — `POST /api/feed/dwell` measures total visible time for one tab visit, separately from per-post dwell. Session IDs group tab activity but are not authentication.

**Errors:**
`403 Forbidden` when unauthenticated, `404 Not Found` `User not found with username: <ghost>` on recommended only (username lookup), `405 Method Not Allowed` for `POST/PUT/DELETE` on same path, `400 Bad Request` for `?page=abc` (`MethodArgumentTypeMismatchException`), `500 Internal Server Error` only if both recommendation and chronological fail. Recommendation timeout/5xx/empty body/parse failure never returns 5xx — it logs `WARN` and returns chronological page transparently.

**Dependencies:**
`recommendation.base-url` (`RECOMMENDATION_URL` env, default `http://recommendation:8000` via `RestClientConfig`) and `recommendation.timeout-ms` (`RECOMMENDATION_TIMEOUT_MS`, default `1500`, `500` in tests) with `SimpleClientHttpRequestFactory` connect/read timeout and `GET /health` polling (docker-compose `interval 10s`).

Both endpoints log `REQUEST_FEED` with `metadata {feed_type: chronological|recommended}` for analytics; see [Event Logging](#event-logging).

### Topics (`/api/topics`)

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/topics/hot` | bearer | Returns the five most important post terms from Analytics with their post counts |

```json
{
  "topics": [
    { "term": "python", "documentFrequency": 17 }
  ]
}
```

The endpoint is available to every authenticated platform user. It requests
`GET /api/analytics/public/topics` through `AnalyticsClient`; Analytics owns the
five-topic limit, seven-day window, TF-IDF calculation, and Redis cache. The
backend does not read or duplicate Analytics cache internals. A timeout or
upstream error returns `502 Bad Gateway`, while the rest of the application
remains available.

### Media (`/api/media`)

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/api/media` | bearer | Uploads a file (`multipart/form-data`, field `file`, max 50 MB); returns `{id, url}` |
| GET | `/api/media/{mediaId}` | bearer | Streams the stored file with its MIME type |
| GET | `/api/media/{mediaId}/metadata` | bearer | Returns metadata: `id`, `size`, `name`, `mimeType`, `createdAt` |

Uploads are content-addressed by SHA-256, so identical bytes share one file on
disk. Media metadata is scoped per owner: re-uploading identical bytes as the
same user returns that user's existing `{id, url}`, while another user receives
their own metadata row. This prevents callers from attaching media owned by
someone else.

Supported media types are JPEG, PNG, GIF, WebP, MP4, and WebM. The service
rejects empty files, unsupported types, and content whose magic bytes do not
match its declared MIME type. Downloads are returned with `nosniff` and safe
inline disposition headers.

---

## Authentication & Authorization

1. `POST /api/auth/register` creates the user (password hashed with BCrypt) and immediately returns a JWT. `POST /api/auth/login` verifies credentials through Spring Security's `AuthenticationManager` and returns a fresh token.
2. The JWT is signed with HS256 and contains `sub` (username), `iat`, and `exp`. The signing secret comes from the `JWT_SECRET` environment variable and must be at least 32 bytes; `JWT_EXPIRATION` controls the token lifetime in milliseconds.
3. Every request passes through `JwtAuthFilter`, which extracts the `Authorization: Bearer <token>` header, validates the token, loads the user, and sets the security context. Sessions are stateless and CSRF is disabled.
4. The following paths are public: `/api/auth/login`, `/api/auth/register`, `/actuator/**`, `/swagger-ui.html`, `/swagger-ui/**`, `/v3/api-docs/**`. Everything else requires authentication.
5. `CustomUserDetailsService` maps user status to account state: only `ACTIVE` users are enabled, and `SUSPENDED` users have their account locked.

The OpenAPI specification with a global `bearerAuth` security scheme is available at `/swagger-ui.html`.

---

## Media Storage

Media binaries are stored on the **local filesystem** — object storage is not used in the current implementation.

- `ObjectStorageService` is a small interface (`uploadObject`, `download`, `delete`) that decouples the media flow from the concrete backend.
- `LocalStorageService` is the current implementation. Files are written to the directory configured by `STORAGE_DIR` (default `uploads`). The file name is the SHA-256 hash of the content, which provides content-based deduplication and stable object keys.
- Download and delete operations verify that the resolved path stays inside the storage directory to prevent path-traversal attacks.
- The database only stores metadata: `size`, `name`, `mime_type`, `sha_256` (unique), `created_at`, `owner_id`. Media is referenced from posts (`media_id`) and user profiles (`profile_picture`).

---

## Event Logging

User behavior is recorded by explicit, best-effort calls to `EventLogService` from the service layer:

- Service methods call `eventLogService.logX(...)` (e.g. `logLogin`, `logProfileView`, `logFeedRequest`) wrapped in `logXSafely` helpers that swallow failures, so analytics never breaks the request.
- The `EventLogService` methods are `@Async`: events are persisted out of band on a bounded executor with caller-runs backpressure.
- Events that reference newly created users or posts are scheduled after the surrounding transaction commits, avoiding foreign-key/visibility races.
- `sarv_event_log_persisted_total` and `sarv_event_log_failed_total` expose persistence outcomes and persistence failures are logged with their exception.
- The `event_logs` schema also includes `session_id` (groups actions of one usage session; unrelated to JWT) and `metadata` (JSONB, for event-specific information). The session id is frontend-owned (one UUID per tab visit) and arrives via the `X-Session-Id` header, with the dwell body as fallback. Per-type `metadata` conventions: `REQUEST_FEED` holds `{feed_type: chronological|recommended}`; dwell reports hold `{duration_ms, source: DETAIL|FEED}`.
- `VIEW_POST` therefore has two shapes: bare impression rows (written by `GET /api/posts/{postId}`) and dwell rows (written by `POST /api/posts/{postId}/dwell`, `durationMs` validated `1..1800000`). View counts must exclude dwell rows (`metadata ? 'duration_ms'`); engagement is `AVG((metadata->>'duration_ms')::bigint)` over dwell rows. Rows of one visit pair up via `(user_id, post_id, session_id)` ordered by `created_at`.

Event types: `VIEW_POST`, `LIKE_POST`, `DISLIKE_POST`, `CREATE_COMMENT`, `REPOST_POST`, `QUOTE_POST`, `FOLLOW_USER`, `UNFOLLOW_USER`, `VIEW_PROFILE`, `CREATE_POST`, `REQUEST_FEED`, `LOGIN`, `REGISTER`, `FEED_DWELL`. `REQUEST_FEED` is produced by chronological, following, and recommended feeds. Quote posts map to `QUOTE_POST`; registration logs both `LOGIN` (automatic login) and `REGISTER`. `FEED_DWELL` stores `{feed_type, duration_ms}` and measures total visible time in a feed tab visit.

---

## Error Handling

All errors are converted to RFC 9457 `ProblemDetail` responses by `GlobalExceptionHandler`:

| Situation | HTTP Status |
|-----------|-------------|
| Entity not found (user, post, media) | `404 Not Found` |
| Validation failures, malformed JSON, bad requests | `400 Bad Request` |
| Unauthorized modification (not the owner) | `403 Forbidden` |
| Duplicate username | `409 Conflict` |
| Duplicate resource races (data-integrity violations) | `409 Conflict` |
| Bad credentials / authentication failure | `401 Unauthorized` |
| Redis-backed auth/upload rate limit exceeded | `429 Too Many Requests` |
| Wrong HTTP method on an existing path | `405 Method Not Allowed` |
| Escaped downstream recommendation failure | `502 Bad Gateway` |
| Analytics unavailable while loading hot topics | `502 Bad Gateway` |
| Storage failures and unexpected exceptions | `500 Internal Server Error` |

Each `ProblemDetail` includes `status`, `title`, `detail`, and `instance` (the request URI). Notes: unsupported media types map to `400` (not the usual `415`); the `502` path is currently unreachable from the feed endpoints because `FeedService` catches downstream failures and falls back to the chronological feed.

---

## Pagination

List endpoints return Spring Data `Page` objects with `page`, `size`, `totalElements`, and `totalPages`. Default page size is 20; sorting defaults: user search by `username`, user posts and post search by `createdAt DESC`, post comments by server-driven `sortBy` (`NEWEST`/`MOST_LIKED`), followers by `follower.username`, following by `followed.username`, chronological feed by `createdAt DESC`; reacted posts and recommended feed are **unsorted** (ordering by reaction date newest-first and `score desc` server-side respectively, any client `sort` is ignored). Clients can override with standard `page`, `size`, `sort` query parameters except where the ordering is server-driven; recommended forwards `page/size` to the recommendation service (`size` 1–100) and uses its `total` for page metadata.

---

## Database & Migrations

- Schema is managed exclusively by Flyway migrations in `backend/src/main/resources/db/migration/` (`V1` initial schema through `V10` owner-scoped media deduplication). V9 adds reaction/counter integrity constraints, a deterministic visible-feed index, and the `FEED_DWELL` event type; V10 scopes media metadata uniqueness to `(sha_256, owner_id)`.
- Hibernate is configured with `ddl-auto=validate`, so entity mappings are checked against the migrated schema at startup.
- The full schema is described in [4-Database.md](./4-Database.md).

---

## Configuration & Environment

Required environment variables (see `.env.example` at the repository root):

| Variable | Description |
|----------|-------------|
| `DB_URL` | JDBC URL of the PostgreSQL database |
| `DB_USERNAME` | Database user |
| `DB_PASSWORD` | Database password |
| `JWT_SECRET` | JWT signing secret (min 32 bytes) |
| `JWT_EXPIRATION` | Token lifetime in milliseconds |
| `STORAGE_DIR` | Media storage directory (default `uploads`) |
| `RECOMMENDATION_URL` | Base URL of recommendation service (default `http://recommendation:8000`; `http://localhost:8000` locally) |
| `RECOMMENDATION_TIMEOUT_MS` | HTTP timeout for recommendation calls in ms (default `1500`; `500` in tests) |
| `ANALYTICS_URL` | Base URL of the Analytics API (default `http://analytics_api:8001`; Compose uses the same host) |
| `ANALYTICS_TIMEOUT_MS` | HTTP timeout for Analytics calls in ms (default `2000`; `500` in tests) |
| `FEED_CACHE_TTL_SECONDS` | TTL for cached chronological/following page IDs (default `15`) |
| `SPRING_DATA_REDIS_URL` | Redis connection URL (Compose uses `redis://redis:6379/0`) |
| `RATE_LIMIT_ENABLED` | Enable Redis-backed auth/upload rate limits (default `true`; disabled in tests) |
| `RATE_LIMIT_LOGIN_PER_MINUTE` | Login attempts per IP per minute (default `10`) |
| `RATE_LIMIT_REGISTER_PER_MINUTE` | Registration attempts per IP per minute (default `5`) |
| `RATE_LIMIT_UPLOAD_PER_MINUTE` | Upload attempts per IP per minute (default `20`) |

File uploads are limited to 50 MB per request (`spring.servlet.multipart`).

Redis-backed limits protect login, registration, and upload endpoints. Limits are
per client IP and fixed one-minute windows; a Redis outage fails open so
authentication remains available. Exceeding a limit returns `429` with
`Retry-After: 60`. Isolated load-test environments should disable or raise these
limits as documented in `load_tests/README.md`.

---

## Testing

The test suite covers:

- **Controller tests** with MockMvc for all controllers including `FeedController` (chronological and recommended: pagination, auth, 404, 405, identical `Page<PostResponse>` shape, sort-ignored), `TopicController` (auth, response shape, empty data, Analytics failure), and `PostController` (user posts, post comments with `sortBy`, reacted posts with `filter`, post search, validation, auth, pagination metadata).
- **Service unit tests** for Auth, User, Follow, Post, Reaction, Media, and `Feed` (global, following, recommended, and feed dwell), plus `CustomUserDetailsService`. `AnalyticsClientTest` verifies upstream field mapping, empty lists, and error translation.
- **Repository tests** for followed-user feeds, visible/deleted posts, post listings, comments, reactions, search, counters, and pagination.
- **Event persistence tests** use real PostgreSQL and assert login, post-dwell, and feed-dwell rows and metadata.
- H2 is gone from the test classpath. JPA tests run against real PostgreSQL via Testcontainers: the shared `PostgresContainerBase` (`support/`, `postgres:18-alpine`, `@ServiceConnection`) spins up a container per test class, Flyway runs the real migrations, and Hibernate uses `ddl-auto=validate`. Docker is required to run the backend tests. `recommendation.base-url=http://localhost:8000` is stubbed in `src/test/resources/application.properties`.

Run the tests from the `backend/` directory:

```
./mvnw test
```

---

## Running the Service

The service is containerized. From the repository root:

```
docker compose up --build
```

This starts PostgreSQL, the Core Backend (port `8080`), the Recommendation Service (port `8000`), and the Frontend web client (port `3000`; see [7-Frontend.md](./7-Frontend.md)), plus the monitoring stack: Prometheus (port `9090`, scrapes `core-backend:8080/actuator/prometheus` among others per `monitoring/prometheus.yml`), Grafana (port `3001`, provisioned dashboards in `monitoring/grafana/`), and the Postgres/Redis exporters. A named volume (`uploads`) persists media files across container restarts. Alternatively, run locally with `./mvnw spring-boot:run` after exporting the environment variables above.

---

## Implementation Status

Current status:

- **Feed generation:** ✅ Implemented — global chronology, authenticated followed-user feed, and recommended feed, all with deterministic pagination; chronological and following also record feed-session dwell.
- **Recommendation integration:** ✅ Implemented — see [Recommendation Service](./6-Recommendation.md).
- **Analytics integration:** ✅ Implemented — authenticated `GET /api/topics/hot` proxies the fixed public hot-topics report with a bounded timeout and isolated failure behavior.
- **Monitoring:** ✅ Implemented — Actuator exposes `health,metrics,prometheus`; Prometheus scrapes backend, exporters, recommendation, and analytics; Grafana provisions dashboards and Prometheus evaluates availability/error/latency alerts.
- **Write integrity:** ✅ Implemented — soft deletion preserves the required author reference, hidden posts cannot be mutated, reaction values/counters are constrained, registration is transactional, and existing tokens are rejected for inactive accounts.
- **Redis:** the analytics API caches topic reports, the core backend caches chronological/following feed page IDs for 15 seconds, and Redis backs login/registration/upload rate limits. Cache hits still perform hydration and view recording; Redis failures fail open. Post create/update/delete and follow/unfollow bump a cache version to invalidate old pages.