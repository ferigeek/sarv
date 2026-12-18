# Recommendation Service

The Recommendation Service is an independent FastAPI component that ranks candidate posts for the Sarv feed. It reads only from the shared PostgreSQL database and returns ranked post IDs and scores to the Core Backend.

This document reflects the current implementation.

---

## Overview

The Core Backend calls this service from `GET /api/feed/recommended`, hydrates the returned post IDs, and falls back to the chronological feed if ranking is unavailable.

Key properties:

- Stateless and safe to scale horizontally
- Synchronous, with graceful degradation in the Core Backend
- Read-only access to `posts`, `follows`, and `reactions`
- A small PyTorch text model trained offline on MIND
- No MIND dataset or training process in Docker

The service consists of four short modules:

| File | Responsibility |
|---|---|
| `main.py` | FastAPI app: `/feed`, `/health`, `/metrics` |
| `model.py` | Tokenizer, PyTorch network, checkpoint loading, scoring |
| `database.py` | PostgreSQL connection, candidate and history queries |
| `scoring.py` | Normalization, social signals, final ordering |
| `train.py` | Standalone MIND training script |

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

`database.py` reads database settings from environment variables:

| Variable | Description | Default |
|---|---|---|
| `DB_NAME` | PostgreSQL database | required |
| `DB_USERNAME` | Database user | required |
| `DB_PASSWORD` | Database password | required |
| `DB_HOST` | Database host | `localhost` |
| `DB_PORT` | Database port | `5432` |
| `RECOMMENDATION_MODEL_PATH` | Optional model artifact override | `artifacts/mind_recommender.pth` |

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

Scores are in `[0, 1]`. The Core Backend ignores the score value and uses only the returned order.

### `GET /metrics`

Prometheus HTTP metrics, scraped by the configured `sarv-recommendation` job. `/metrics` and `/health` are excluded from request metrics.

---

## Candidate Generation and History

`get_candidate_posts(user_id)` returns up to 200 recent posts in a single query:

- Non-deleted `NORMAL` posts from the last seven days
- Ordered with followed authors first, then higher like/view engagement, then recency and ID
- Deleted posts and other post types are excluded

`get_liked_post_contents(user_id)` returns the content of the user's 20 most recent liked posts.

---

## MIND Model

MIND provides news text, clicked histories, and labeled impressions, but no likes, follows, or post age. It is therefore used only to estimate **content relevance**; Sarv-specific social signals remain deterministic.

Training uses `MINDlarge_train`:

- `news.tsv` title and abstract text
- `behaviors.tsv` clicked history and impression labels
- The first 10,000 valid behaviors and the top 10,000 words by frequency

`model.py` defines a simple two-tower text network:

- Each text is lowercased, tokenized, and truncated to 20 tokens.
- Tokens are looked up in a 64-dimensional `nn.Embedding` table (`padding_idx=0`), mean-pooled over known tokens, and passed through a `Linear + ReLU` layer.
- The user vector is the average of up to 10 history item encodings.
- The candidate vector is encoded by the same network.
- A small `Linear` head scores `user * candidate`; sigmoid produces click probabilities.

At serving time:

1. The user's latest 20 liked Sarv posts form the history (the encoder averages up to the last 10 valid items).
2. Candidate post content is encoded with the same vocabulary and network.
3. Scores are min-max normalized to `[0, 1]` within the request without changing their order.

Users without liked history, posts without usable text, or an unavailable model receive content relevance `0`. If scoring raises an exception, the service logs it and ranks with social signals only.

### Training

`train.py` has no command-line options. Edit the constants at the top (`MAX_BEHAVIORS`, `EPOCHS`, etc.) if needed, then run from the recommendation directory:

```bash
uv run python train.py
```

The script reads `../../MIND dataset/MINDlarge_train`, trains with `BCEWithLogitsLoss` and Adam for 3 epochs, prints batch and epoch losses, and writes weights, vocabulary, and config to `artifacts/mind_recommender.pth`. There is no offline evaluation step. The artifact can then be committed or used by Docker.

---

## Final Scoring

Each post is scored once:

```text
score = 0.55 * neural_relevance
      + 0.15 * followed_author
      + 0.15 * recency
      + 0.15 * popularity
```

- **Neural relevance:** normalized MIND model click probability
- **Followed author:** `1` if the user follows the author, otherwise `0`
- **Recency:** `1 / (1 + age_hours / 48)`
- **Popularity:** `log1p(max(2*likes + views - 2*dislikes, 0)) / log1p(100)`, capped at `1`

Zero-engagement new posts still receive a recency score. Ties are broken by creation time and post ID so pagination is stable.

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
- Installs the locked dependencies, including CPU PyTorch
- Copies the runtime modules and `artifacts/mind_recommender.pth`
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

- Tokenization, encoding, scoring, and checkpoint round-trip
- MIND parsing and a small synthetic training run
- Social signals, score normalization, and stable ranking
- `/feed` contract, pagination, model-failure fallback, and `/health`
- Backend contract tests for the recommended feed remain in `FeedServiceRecommendedTest` and `FeedControllerRecommendedTest`

---

## Current Status and Limitations

Implemented:

- Single-query candidate retrieval and liked-post history
- PyTorch MIND content model and standalone training script
- Neural plus social scoring with stable pagination
- Graceful model and service failure behavior
- Docker packaging, healthcheck, and Prometheus HTTP metrics
- Python unit tests

Known limitations:

- MIND is English news data; relevance transfers imperfectly to social posts and non-English content.
- Social signals are deterministic and not yet learned from Sarv interactions.
- MIND clicks are implicit positives, while Sarv currently uses liked posts as content history.
- The model does not use MIND category or entity data.
- Redis caching and connection pooling are not used by this service.
- Real online engagement comparisons require sufficient production interaction data.
