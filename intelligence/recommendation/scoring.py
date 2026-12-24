import math
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Mapping, Sequence

CONTENT_WEIGHT = 0.40
AUTHOR_WEIGHT = 0.15
FOLLOW_WEIGHT = 0.15
RECENCY_WEIGHT = 0.15
POPULARITY_WEIGHT = 0.15

RECENCY_HALF_LIFE_HOURS = 48
POPULARITY_NORMALIZATION = 100


@dataclass
class Post:
    post_id: str
    like_count: int
    dislike_count: int
    view_count: int
    created_at: datetime
    content: str | None = None
    from_followed: bool = False
    author_id: str | None = None
    author_affinity: float = 0.0


def calculate_author_affinity(weights: Mapping[str, float]) -> dict[str, float]:
    total = sum(max(weight, 0.0) for weight in weights.values())
    if total <= 0:
        return {}
    denominator = math.log1p(total)
    return {
        author_id: math.log1p(weight) / denominator
        for author_id, weight in weights.items()
        if weight > 0
    }


def normalize_scores(scores: Sequence[float]) -> list[float]:
    if not scores:
        return []
    lowest = min(scores)
    spread = max(scores) - lowest
    if spread <= 1e-12:
        return [0.0] * len(scores)
    return [(score - lowest) / spread for score in scores]


def score_post(post: Post, content_score: float = 0.0, now: datetime | None = None) -> float:
    now = now or datetime.now(timezone.utc)

    engagement = max(
        2 * post.like_count + post.view_count - 2 * post.dislike_count,
        0,
    )
    popularity = min(
        math.log1p(engagement) / math.log1p(POPULARITY_NORMALIZATION),
        1.0,
    )

    age_hours = max((now - post.created_at).total_seconds() / 3600, 0)
    recency = 1 / (1 + age_hours / RECENCY_HALF_LIFE_HOURS)
    content = min(max(content_score, 0.0), 1.0)
    affinity = min(max(post.author_affinity, 0.0), 1.0)

    return (
        CONTENT_WEIGHT * content
        + AUTHOR_WEIGHT * affinity
        + FOLLOW_WEIGHT * (1.0 if post.from_followed else 0.0)
        + RECENCY_WEIGHT * recency
        + POPULARITY_WEIGHT * popularity
    )


def rank_posts(
    posts: Sequence[Post],
    content_scores: Sequence[float] | None = None,
    now: datetime | None = None,
) -> list[tuple[Post, float]]:
    if content_scores is None:
        content_scores = [0.0] * len(posts)
    if len(posts) != len(content_scores):
        raise ValueError("posts and content_scores must have the same length")

    now = now or datetime.now(timezone.utc)
    ranked = [
        (post, score_post(post, relevance, now))
        for post, relevance in zip(posts, content_scores)
    ]
    ranked.sort(key=_sort_key, reverse=True)
    return ranked


def _sort_key(ranked_post: tuple[Post, float]) -> tuple:
    post, score = ranked_post
    created_at = post.created_at.timestamp() if post.created_at else 0.0
    try:
        post_id = int(post.post_id)
    except (TypeError, ValueError):
        post_id = -1
    return score, created_at, post_id
