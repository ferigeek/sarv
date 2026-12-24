# Recommendation Service

FastAPI service for the personalized Sarv feed. It reads candidate posts and user signals from the shared PostgreSQL database, ranks them, and returns post IDs with scores.

```text
GET /feed?user_id=&page=&size=  -> ranked post_id + score with total
GET /health                     -> status and whether the content model loaded
GET /metrics                    -> Prometheus metrics
```

The Core Backend calls `GET /feed` from `GET /api/feed/recommended` and falls back to the chronological feed if this service fails. The response contract is unchanged.

## Ranking

Candidates come from recent trending posts, posts from followed users, and posts from followers. Duplicate posts are removed, and a post receives the followed-author signal if any source is a followed author.

A content model trained on the [MIND dataset](https://msnews.github.io/) estimates how similar each candidate is to posts the user liked. Its per-request outputs are scaled to `[0, 1]`, then combined with social signals:

| Signal | Weight | Meaning |
|---|---:|---|
| Content relevance | 0.40 | MIND TF-IDF/logistic-regression similarity to liked-post history |
| Author affinity | 0.15 | Normalized recent interaction weight with the candidate's author |
| Followed author | 0.15 | Candidate author is followed by the requesting user |
| Recency | 0.15 | 48-hour half-life |
| Popularity | 0.15 | Logarithmic likes/views with dislikes subtracted, capped at 1 |

Author affinity uses likes, comments, reposts, and views from the last 90 days; a view has one tenth the weight of a positive interaction. Normalizing by the user's total interaction weight incorporates their average engagement level without adding a term that is constant for every candidate. Users with no liked-post history or posts with no text use content relevance `0`, so cold-start ranking still works through the other signals. If the model artifact is missing or scoring fails, the service continues with social ranking only.

## MIND Content Model

The model uses the MIND title and abstract text. For each impression it builds four features:

- Mean similarity to the user's clicked-history centroid
- Maximum similarity to the five most recent clicked items
- Similarity to the latest clicked item
- Logarithm of history size

`MINDlarge_train` fits the TF-IDF vectorizer and logistic regression. `MINDlarge_dev` is used for evaluation against a smoothed candidate-CTR popularity baseline.

The compact artifact is at `artifacts/mind_content_model.joblib`; the MIND dataset itself is not included in Docker or Git. Metrics are written to `artifacts/mind_metrics.json`.

Current evaluation with 48,938 training behaviors and 4,514 dev impressions:

| Ranker | nDCG@10 | MRR@10 |
|---|---:|---:|
| Content model | 0.3563 | 0.3041 |
| Cosine similarity | 0.3554 | 0.3035 |
| Popularity | 0.3298 | 0.2705 |

Retrain from the recommendation directory:

```bash
uv run python train_mind.py \
  --train-dir "../../MIND dataset/MINDlarge_train" \
  --dev-dir "../../MIND dataset/MINDlarge_dev" \
  --max-train-behaviors 50000 \
  --train-stride 40 \
  --max-dev-behaviors 5000 \
  --dev-stride 75
```

Set `--max-train-behaviors 0` to process all sampled rows. A different artifact path can be selected at runtime with `RECOMMENDATION_MODEL_PATH`.

## Run

Local, with `DB_*` variables configured:

```bash
uv sync
uv run uvicorn main:app --reload --port 8000
```

Docker:

```bash
docker compose up --build recommendation
```

The Docker image includes the trained artifact. The shared database connection uses `DB_NAME`, `DB_USERNAME`, `DB_PASSWORD`, `DB_HOST`, and `DB_PORT`.

## Tests

```bash
uv run python -m unittest discover -s tests -v
```

Coverage includes ranking signals, cold start, candidate deduplication, author affinity, model artifact loading, training data parsing, MIND ranking metrics, pagination, API contract, and model-failure fallback.

## Limitations

MIND is news click data and does not include Sarv follows, likes, or post age, so it is used only for content relevance. Social ranking remains deterministic. MIND-derived content similarity should eventually be complemented by a model trained on Sarv's own interaction logs once enough data exists.
