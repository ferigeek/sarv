# Recommendation Service

FastAPI service for the personalized Sarv feed. It reads candidate posts and liked-post history from PostgreSQL, scores them with a small PyTorch model trained on the MIND dataset plus social signals, and returns ranked post IDs.

```text
GET /feed?user_id=&page=&size=  -> ranked post_id + score with total
GET /health                     -> status and whether the model loaded
GET /metrics                    -> Prometheus metrics
```

The Core Backend calls `GET /feed` from `GET /api/feed/recommended` and falls back to the chronological feed if this service fails. The response contract is unchanged.

## Ranking

1. Candidates are up to 200 recent non-deleted `NORMAL` posts from the last 7 days, with followed authors first and then higher engagement.
2. The user's latest 20 liked post contents are used as their history.
3. The PyTorch model estimates click relevance for each candidate from the history and candidate text.
4. Model outputs are normalized to `[0, 1]` for the request and combined with social signals:

| Signal | Weight | Meaning |
|---|---:|---|
| Neural relevance | 0.55 | MIND text model click probability, normalized per request |
| Followed author | 0.15 | Candidate author is followed by the requesting user |
| Recency | 0.15 | 48-hour half-life |
| Popularity | 0.15 | Logarithmic likes/views with dislikes subtracted, capped at 1 |

If the model artifact is missing or scoring fails, or the user has no liked history, content relevance is `0` and ranking falls back to the social signals.

## MIND Model

`model.py` defines a two-tower text network:

- Each news text is tokenized and embedded with a learned 64-dimensional embedding table, mean-pooled over tokens, then passed through a `Linear + ReLU` layer.
- The user vector is the average encoding of up to 10 clicked/history items.
- A small head scores `user * candidate` and sigmoid gives a click probability.

`train.py` trains on `../../MIND dataset/MINDlarge_train` using title and abstract text and a fixed sample of 10,000 behaviors. It has no command-line options: edit the constants at the top if needed, then run it. It prints batch and epoch losses and writes the checkpoint (weights, vocabulary, config) to `artifacts/mind_recommender.pth`.

```bash
cd intelligence/recommendation
uv run python train.py
```

The MIND dataset itself is not included in Docker or Git. Override the artifact path at runtime with `RECOMMENDATION_MODEL_PATH`.

## Run

Local, with `DB_NAME`, `DB_USERNAME`, and `DB_PASSWORD` exported (`DB_HOST` defaults to `localhost`, `DB_PORT` to `5432`):

```bash
uv sync
uv run uvicorn main:app --reload --port 8000
```

Docker:

```bash
docker compose up --build recommendation
```

The Docker image includes the trained artifact.

## Tests

```bash
uv run python -m unittest discover -s tests -v
```

Coverage includes model encoding and checkpoint round-trip, MIND parsing and a tiny training run, scoring signals and normalization, pagination, API contract, and model-failure fallback.

## Limitations

MIND is English news click data and does not include Sarv follows, likes, or post age, so the learned model is used only for content relevance. Social signals remain deterministic. The model should eventually be trained or fine-tuned on Sarv's own interaction data once enough exists.
