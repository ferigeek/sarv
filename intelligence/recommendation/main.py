import logging

from fastapi import FastAPI, HTTPException, Query
from prometheus_fastapi_instrumentator import Instrumentator

from database import (
    check_database,
    get_author_interaction_weights,
    get_candidate_posts,
    get_liked_post_contents,
)
from model import load_model
from scoring import calculate_author_affinity, normalize_scores, rank_posts

logger = logging.getLogger(__name__)

app = FastAPI()

# Excluded so scrape/healthcheck traffic doesn't drown out real request metrics.
Instrumentator(excluded_handlers=["/metrics", "/health"]).instrument(app).expose(app)


def _load_model():
    try:
        model = load_model()
        if model is None:
            logger.warning("Model artifact not found; using social ranking only")
        return model
    except Exception:
        logger.exception("Failed to load the recommendation model")
        return None


MODEL = _load_model()


@app.get("/health")
def health():
    try:
        database_ready = check_database()
    except Exception:
        logger.exception("Database health check failed")
        database_ready = False
    if not database_ready:
        raise HTTPException(status_code=503, detail="Database unavailable")
    return {"status": "ok", "model_loaded": MODEL is not None}


@app.get("/feed")
def get_feed(
    user_id: str = Query(..., pattern=r"^\d+$", description="Numeric user ID"),
    page: int = Query(0, ge=0, description="Zero-based page index"),
    size: int = Query(20, ge=1, le=100, description="Page size"),
):
    posts = get_candidate_posts(user_id)
    history = get_liked_post_contents(user_id)
    affinities = calculate_author_affinity(get_author_interaction_weights(user_id))
    for post in posts:
        post.author_affinity = affinities.get(post.author_id or "", 0.0)

    raw_scores = _score_contents(history, [post.content or "" for post in posts])
    ranked = rank_posts(posts, normalize_scores(raw_scores))

    total = len(ranked)
    start = page * size
    paged = ranked[start : start + size]

    return {
        "user_id": user_id,
        "posts": [
            {"post_id": post.post_id, "score": round(score, 6)}
            for post, score in paged
        ],
        "page": page,
        "size": size,
        "total": total,
    }


def _score_contents(history: list[str], candidates: list[str]) -> list[float]:
    if MODEL is None or not history or not candidates:
        return [0.0] * len(candidates)

    try:
        return MODEL.score(history, candidates)
    except Exception:
        logger.exception("Model scoring failed; using social ranking only")
        return [0.0] * len(candidates)
