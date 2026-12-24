import logging

from fastapi import FastAPI, Query
from prometheus_fastapi_instrumentator import Instrumentator

from candidate import CandidateGenerator
from content_model import load_content_model
from scoring import normalize_content_scores, rank_posts

logger = logging.getLogger(__name__)

app = FastAPI()

# Excluded so scrape/healthcheck traffic doesn't drown out real request metrics.
Instrumentator(excluded_handlers=["/metrics", "/health"]).instrument(app).expose(app)


def _load_model():
    try:
        return load_content_model()
    except Exception:
        logger.exception("Failed to load the content recommendation model")
        return None


CONTENT_MODEL = _load_model()


@app.get("/health")
def health():
    return {"status": "ok", "model_loaded": CONTENT_MODEL is not None}


@app.get("/feed")
def get_feed(
    user_id: str,
    page: int = Query(0, ge=0, description="Zero-based page index"),
    size: int = Query(20, ge=1, le=100, description="Page size"),
):
    """
    Returns a ranked list of recommended post IDs with their scores
    for the given user. Supports pagination via page/size forwarded from
    the backend; sorting is always by server-side ranking (score desc).
    """
    candidate_set = CandidateGenerator(user_id).generate_candidates()
    posts = candidate_set.posts

    content_scores = _score_contents(
        candidate_set.history_contents,
        [post.content or "" for post in posts],
    )
    ranked = rank_posts(posts, normalize_content_scores(content_scores))

    total = len(ranked)
    start = page * size
    end = start + size
    paged = ranked[start:end] if start < total else []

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


def _score_contents(history: list[str], candidate_texts: list[str]) -> list[float]:
    if CONTENT_MODEL is None or not history or not candidate_texts:
        return [0.0] * len(candidate_texts)

    try:
        return CONTENT_MODEL.score(history, candidate_texts)
    except Exception:
        logger.exception("Content model scoring failed; using social ranking only")
        return [0.0] * len(candidate_texts)
