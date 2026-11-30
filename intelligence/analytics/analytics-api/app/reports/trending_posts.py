from datetime import datetime

from sqlalchemy import text
from sqlalchemy.orm import Session

from app.errors import ReportValidationError
from app.reports.common import resolve_bounds
from app.schemas.reports import TrendingPost, TrendingPostsResponse

DEFAULT_LIMIT = 10
MAX_LIMIT = 50


def validate_limit(limit: int) -> None:
    if not 1 <= limit <= MAX_LIMIT:
        raise ReportValidationError(
            f"Invalid limit {limit!r}: expected 1..{MAX_LIMIT}"
        )


def trending_posts_report(
    db: Session,
    start_time: datetime | None,
    end_time: datetime | None,
    limit: int,
) -> TrendingPostsResponse:
    start, end = resolve_bounds(start_time, end_time)
    validate_limit(limit)

    rows = db.execute(
        text(
            """
            SELECT
                p.id AS post_id,
                p.user_id,
                u.username,
                u.display_name,
                LEFT(COALESCE(p.content, ''), 280) AS content,
                p.created_at,
                p.view_count,
                p.like_count,
                p.dislike_count,
                p.comment_count,
                (
                    p.like_count + p.comment_count + p.view_count
                ) AS engagement_score
            FROM posts p
            JOIN users u ON u.id = p.user_id
            WHERE p.deleted_at IS NULL
              AND p.created_at >= :start_time
              AND p.created_at < :end_time
            ORDER BY engagement_score DESC, p.created_at DESC, p.id DESC
            LIMIT :limit
            """
        ),
        {"start_time": start, "end_time": end, "limit": limit},
    ).all()

    posts = [
        TrendingPost(
            post_id=int(post_id),
            user_id=int(user_id),
            username=username,
            display_name=display_name,
            content=content,
            created_at=created_at,
            view_count=int(view_count),
            like_count=int(like_count),
            dislike_count=int(dislike_count),
            comment_count=int(comment_count),
            engagement_score=int(engagement_score),
        )
        for (
            post_id,
            user_id,
            username,
            display_name,
            content,
            created_at,
            view_count,
            like_count,
            dislike_count,
            comment_count,
            engagement_score,
        ) in rows
    ]
    return TrendingPostsResponse(
        start_time=start,
        end_time=end,
        limit=limit,
        posts=posts,
    )
