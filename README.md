# Sarv (سرو)

<p align="center">
  <img src="assets/icons/icon_sarv_256.png" alt="Sarv logo" width="128" />
</p>

<p align="center">
<a href="README_FA.md">فارسی</a>
</p>

---

A backend-oriented intelligent social feed platform built as a university project focusing on scalable architecture, recommendation systems, and user interaction analytics.

---

Sarv is designed as a simplified but realistic social media backend, similar in concept to platforms like X (Twitter). The main idea is to simulate how modern social feeds are generated and personalized using both traditional backend logic and an intelligence layer.

The system is built around a Java Spring Boot backend that handles core responsibilities such as authentication, user management, posts, and feed generation. On top of that, a separate Python-based intelligence layer is responsible for ranking and analyzing content based on user behavior and interactions. All persistent data is stored in PostgreSQL, while media files are stored on the backend's local filesystem (content-addressed by their SHA-256 hash) with only metadata kept in the database.

The repository is structured as a monorepo. The backend lives under `backend/`, the intelligence modules are under `intelligence/`, and all project documentation is located in `docs/`. The documentation itself is multilingual, with English and Persian versions, and is deployed automatically through GitHub Pages.

A high-level view of the system looks like this:

```mermaid
flowchart LR
User --> Client --> Backend
Backend --> DB[(PostgreSQL)]
Backend --> Storage[(Local File Storage)]
Backend --> Rec[Recommendation Engine]
Backend --> Analytics[Analytics System]
Rec --> DB
Analytics --> DB
```

---

## Services

| Service | Path | Description | Port |
|---|---|---|---|
| Core Backend | `backend/` | Users, auth, posts, reactions, follows, media, feed (Spring Boot) | `8080` |
| Recommendation | `intelligence/recommendation/` | Feed ranking service (FastAPI) | `8000` |
| Analytics API | `intelligence/analytics/analytics-api/` | Dashboard reports + JWT auth (FastAPI) | `8001` |
| Analytics UI | `intelligence/analytics/analytics-ui/` | React analytics dashboard (light/dark/system theme) | `3002` |
| Frontend | `frontend/` | User web client (React + TypeScript, light/dark/system themes) | `3000` |

---

The full documentation, including architecture details, database design, system workflows, and evaluation results, is available on GitHub Pages:

https://ferigeek.github.io/sarv/

### Evaluation and submission material

- [Feed comparison](https://ferigeek.github.io/sarv/en/9-Feed-Evaluation/)
- [Behavior analytics report](https://ferigeek.github.io/sarv/en/10-Behavior-Analytics/)
- [Topic analysis](https://ferigeek.github.io/sarv/en/11-Topic-Analysis/)
- [Load test results](https://ferigeek.github.io/sarv/en/12-Load-Test-Results/)
- [Final report](https://ferigeek.github.io/sarv/en/13-Final-Report/)
- [Postman collection](docs/docs/assets/postman/Sarv.postman_collection.json)

---

## Quick start

### Prerequisites

- Docker Engine with Docker Compose
- At least 4 GB of available memory for the full stack

Create a local environment file and replace every placeholder secret:

```bash
cp .env.example .env
```

`JWT_SECRET` must be a random value of at least 32 bytes. Keep `.env` out of
version control.

Start the complete stack:

```bash
docker compose up --build
```

Services become available at:

| Service | URL |
|---|---|
| Web client | http://localhost:3000 |
| Core backend / Swagger UI | http://localhost:8080/swagger-ui.html |
| Recommendation service | http://localhost:8000/docs |
| Analytics API | http://localhost:8001/docs |
| Analytics dashboard | http://localhost:3002 |
| Grafana | http://localhost:3001 |
| Prometheus | http://localhost:9090 |

The analytics dashboard allows creation of one administrator account; public
registration closes after that account exists.

For the production stack behind Caddy with automatic TLS, see
[`DEPLOYMENT.md`](DEPLOYMENT.md).

### Tests

```bash
# Core backend (Docker required for Testcontainers)
cd backend && ./mvnw test

# Web client
cd frontend && npm ci && npm test && npm run typecheck && npm run lint

# Analytics API
cd intelligence/analytics/analytics-api && uv sync --locked
uv run --frozen python -m unittest discover -s tests -v

# Analytics dashboard
cd intelligence/analytics/analytics-ui && npm ci
npm run lint && node --test && npm run build

# Recommendation service
cd intelligence/recommendation
uv run python -m unittest discover -s tests -v
```

Load tests are documented in [`load_tests/README.md`](load_tests/README.md), and
monitoring operation is documented in [`monitoring/README.md`](monitoring/README.md).
The full-stack CI workflow also boots Compose and runs the live API and browser
workflows against the real services.

## Project layout

- `backend/` — Spring Boot core API
- `frontend/` — React web client
- `intelligence/recommendation/` — Python feed-ranking service
- `intelligence/analytics/` — FastAPI reports API and React dashboard
- `monitoring/` — Prometheus, Grafana, exporters, and alert rules
- `load_tests/` — Locust traffic scenarios and seeding
- `docs/` — bilingual MkDocs documentation