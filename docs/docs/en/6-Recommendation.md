# Recommendation Service

The Recommendation Service is an independent FastAPI component that ranks candidate posts for the Sarv feed. It reads only from the shared PostgreSQL database and returns ranked post IDs and scores to the Core Backend.

This document reflects the current implementation.

---

## Overview

The Core Backend calls this service from `GET /api/feed/recommended`, hydrates the returned post IDs, and falls back to the chronological feed if ranking is unavailable.

Key properties:

- Stateless and safe to scale horizontally
- Synchronous, with graceful degradation in the Core Backend
- Read-only access to `posts`, `follows`, `reactions`, and `event_logs`
- A compact content model trained offline from MIND
- No MIND dataset or training process in Docker

---

## Run

**Local, without Docker:**

```bash
cd intelligence/recommendation
uv sync
uv run uvicorn main:app --reload --port 8000
curl "http://localhost:8000/feed?user_id=1&page=0&size=5"
curl http://localhost:8000/health
```

The service needs the `DB_*` environment variables described below.

**Docker:**

```bash
docker compose up --build recommendation
curl "http://localhost:8000/feed?user_id=1&page=0&size=5"
```

Swagger UI is available at `http://localhost:8000/docs`.

---

## Configuration

`database.py` reads database settings with the `DB_` prefix:

| Variable | Description | Default |
|---|---|---|
| `DB_NAME` | PostgreSQL database | required |
| `DB_USERNAME` | Database user | required |
| `DB_PASSWORD` | Database password | required |
| `DB_HOST` | Database host | `localhost` |
| `DB_PORT` | Database port | `5432` |
| `RECOMMENDATION_MODEL_PATH` | Optional model artifact override | `artifacts/mind_content_model.joblib` |

`docker-compose.yaml` sets `DB_HOST=postgres` and `DB_PORT=5432`. The Core Backend uses `RECOMMENDATION_URL` separately.

---

## API

### `GET /health`

Health probe used by Docker Compose.

```json
{
  "status": "ok",
  "model_loaded": true
}
```

If the model artifact is missing or cannot be loaded, `model_loaded` is `false`; the service still ranks with social signals.

### `GET /feed`

| Parameter | Type | Required | Validation |
|---|---|---|---|
| `user_id` | string | yes | — |
| `page` | int | no | `>= 0`, default `0` |
| `size` | int | no | `1..100`, default `20` |

Example response:

```json
{
  "user_id": "42",
  "posts": [
    { "post_id": "123", "score": 0.58241 },
    { "post_id": "87", "score": 0.4132 }
  ],
  "page": 0,
  "size": 20,
  "total": 87
}
```

Posts are ordered by score descending. `total` is the candidate count before pagination. An out-of-range page returns an empty list. Invalid pagination returns `422`.

Scores are now in `[0, 1]`. The Core Backend ignores the score value and uses only the returned order.

---

## Candidate Generation

`CandidateGenerator(user_id).generate_candidates()` combines three sources over the last seven days:

1. Up to 100 trending normal posts
2. Up to 50 recent posts from followed users
3. Up to 50 recent posts from followers

Deleted posts and non-`NORMAL` posts are excluded. Duplicates are removed while preserving first-seen order. If a post is both trending and from a followed author, the followed-author flag is retained.

Follower posts do not receive the followed-author boost.

The same generator loads user signals used for ranking:

- The content of the user's 20 most recently liked posts
- Weighted interactions with candidate authors from the last 90 days

Author interaction weights are `1.0` for likes, comments, and reposts, and `0.1` for views. Affinity is the author's interaction weight normalized against the user's total interaction weight using `log1p`, producing a value in `[0, 1]`. This normalization incorporates the user's average engagement level without adding a signal that would be identical for every candidate.

---

## MIND Content Model

MIND provides news text, clicked histories, and labeled impressions, but no likes, follows, or post age. It is therefore used only to estimate **content relevance**; Sarv-specific social signals remain deterministic.

Training uses:

- `news.tsv` title and abstract
- `behaviors.tsv` clicked history and impression labels
- `MINDlarge_train` for fitting
- `MINDlarge_dev` for evaluation

Text is represented with `TfidfVectorizer` (`max_features=20_000`, `min_df=2`, English stop words, sublinear TF). Each candidate receives four features:

- Mean cosine similarity to the clicked-history centroid
- Maximum similarity to the five most recent clicked items
- Similarity to the latest clicked item
- Logarithm of history size

A logistic regression estimates click probability. At serving time:

1. The user's latest 20 liked Sarv posts form the history.
2. Candidate post content is transformed with the same vectorizer.
3. Model outputs are scaled to `[0, 1]` within the request without changing their order.

Users without liked history, posts without text, or an unavailable model receive content relevance `0`.

### Offline results

Current artifact: `artifacts/mind_content_model.joblib` (about 722 KB).

| Ranker | nDCG@10 | MRR@10 |
|---|---:|---:|
| Content model | 0.3563 | 0.3041 |
| Cosine similarity | 0.3554 | 0.3035 |
| Popularity baseline | 0.3298 | 0.2705 |

Evaluation used 48,938 training behaviors and 4,514 development impressions. Metrics are stored in `artifacts/mind_metrics.json`.

### Retraining

```bash
cd intelligence/recommendation
uv run python train_mind.py \
  --train-dir "../../MIND dataset/MINDlarge_train" \
  --dev-dir "../../MIND dataset/MINDlarge_dev" \
  --max-train-behaviors 50000 \
  --train-stride 40 \
  --max-dev-behaviors 5000 \
  --dev-stride 75
```

Use a stride to sample evenly across the large files. `--max-train-behaviors 0` processes all sampled rows. The generated artifact and metrics can then be copied or committed for deployment.

---

## Final Scoring

Each post is scored once:

```text
score = 0.40 * content_relevance
      + 0.15 * author_affinity
      + 0.15 * followed_author
      + 0.15 * recency
      + 0.15 * popularity
```

- **Content relevance:** normalized MIND model output
- **Author affinity:** recent interaction weight with the author
- **Followed author:** `1` if the user follows the author, otherwise `0`
- **Recency:** `1 / (1 + age_hours / 48)`
- **Popularity:** `log1p(max(2*likes + views - 2*dislikes, 0)) / log1p(100)`, capped at `1`

Zero-engagement new posts still receive a recency score. Ties are broken by creation time and post ID so pagination is stable.

If content scoring raises an exception, the service logs it and ranks with the social signals only. The response contract remains valid.

---

## Pagination and Integration

- `page` is zero-based and `size` is limited to 100.
- Ranking is computed once over all candidates before slicing.
- `total` is the number of candidates before slicing.
- The Core Backend calls `GET /feed?user_id=&page=&size=` through `RecommendationClient`.
- The backend hydrates IDs with `findAllByIdsFiltered`, preserves order, and drops deleted or missing posts.
- Any recommendation timeout, failure, or empty result triggers the backend's chronological fallback.

---

## Deployment

The recommendation Dockerfile:

- Uses a multi-stage `python:3.13-slim` build with `uv`
- Installs the locked dependencies
- Copies the runtime modules and `artifacts/mind_content_model.joblib`
- Runs as non-root `appuser`
- Exposes port `8000` and serves with Uvicorn

The MIND dataset is not part of the image.

---

## Testing

Run Python tests from the recommendation directory:

```bash
uv run python -m unittest discover -s tests -v
```

Coverage includes:

- Candidate deduplication and followed-author behavior
- Author-affinity normalization
- Cold start, recency, popularity, content, author, and follow signals
- Ranking stability and pagination
- Content model artifact loading and inference
- MIND parsing, training, metrics, and artifact generation
- `/feed` contract and model-failure fallback
- `/health` model state

Backend contract tests for the recommended feed remain in `FeedServiceRecommendedTest` and `FeedControllerRecommendedTest`.

---

## Current Status and Limitations

Implemented:

- Candidate generation and deduplication
- MIND content model and offline evaluation
- Personalized social/content scoring
- Stable pagination and `/feed` contract
- Graceful model and service failure behavior
- Docker packaging, healthcheck, and Prometheus HTTP metrics
- Python unit tests

Known limitations:

- MIND is English news data; relevance transfers imperfectly to social posts and non-English content.
- Social signals are deterministic and not yet learned from Sarv interactions.
- MIND clicks are implicit positives, while Sarv currently uses liked posts as content history.
- Redis caching and connection pooling are not used by this service.
- Real online engagement comparisons require sufficient production interaction data.
