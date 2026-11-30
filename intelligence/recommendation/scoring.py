import math
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Sequence

CONTENT_WEIGHT = 0.40
AUTHOR_WEIGHT = 0.15
FOLLOW_WEIGHT = 0.15
RECENCY_WEIGHT = 0.15
POPULARITY_WEIGHT = 0.15

RECENCY_HALF_LIFE_HOURS = 48
POPULARITY_NORMALIZATION = 100


@dataclass
class PostFeatures:
    post_id: str
    like_count: int
    dislike_count: int
    view_count: int
    created_at: datetime
    from_followed: bool = False
    author_id: str | None = None
    content: str | None = None
    content_relevance: float = 0.0
    author_affinity: float = 0.0


def score_post(features: PostFeatures, now: datetime | None = None) -> float:
    """Combine personalized and social ranking signals into a score in [0, 1]."""
    now = now or datetime.now(timezone.utc)

    engagement = max(
        2 * features.like_count + features.view_count - 2 * features.dislike_count,
        0,
    )
    popularity = min(
        math.log1p(engagement) / math.log1p(POPULARITY_NORMALIZATION),
        1.0,
    )

    age_hours = max((now - features.created_at).total_seconds() / 3600, 0)
    recency = 1 / (1 + age_hours / RECENCY_HALF_LIFE_HOURS)

    content_relevance = min(max(features.content_relevance, 0.0), 1.0)
    author_affinity = min(max(features.author_affinity, 0.0), 1.0)

    return (
        CONTENT_WEIGHT * content_relevance
        + AUTHOR_WEIGHT * author_affinity
        + FOLLOW_WEIGHT * (1.0 if features.from_followed else 0.0)
        + RECENCY_WEIGHT * recency
        + POPULARITY_WEIGHT * popularity
    )


def normalize_content_scores(scores: Sequence[float | None]) -> list[float]:
    """Scale one request's model outputs to [0, 1] without changing their order."""
    valid = [score for score in scores if score is not None and math.isfinite(score)]
    if len(valid) < 2:
        return [0.0] * len(scores)

    lowest = min(valid)
    spread = max(valid) - lowest
    if spread <= 1e-12:
        return [0.0] * len(scores)

    return [
        0.0 if score is None or not math.isfinite(score) else (score - lowest) / spread
        for score in scores
    ]


def rank_posts(
    posts: Sequence[PostFeatures],
    content_scores: Sequence[float] | None = None,
    now: datetime | None = None,
) -> list[tuple[PostFeatures, float]]:
    """Score and order posts once, using stable tie-breakers for pagination."""
    if content_scores is None:
        content_scores = [0.0] * len(posts)
    if len(posts) != len(content_scores):
        raise ValueError("posts and content_scores must have the same length")

    now = now or datetime.now(timezone.utc)
    ranked = []
    for post, relevance in zip(posts, content_scores):
        post.content_relevance = relevance
        ranked.append((post, score_post(post, now)))

    ranked.sort(key=_sort_key, reverse=True)
    return ranked


def _sort_key(ranked_post: tuple[PostFeatures, float]) -> tuple:
    post, score = ranked_post
    created_at = post.created_at.timestamp() if post.created_at else 0.0
    try:
        post_id = int(post.post_id)
    except (TypeError, ValueError):
        post_id = -1
    return score, created_at, post_id
