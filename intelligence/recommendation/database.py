import os
from datetime import datetime, timedelta, timezone

import psycopg

from scoring import Post

VIEW_INTERACTION_WEIGHT = 0.1
AFFINITY_WINDOW_DAYS = 90


def get_connection() -> psycopg.Connection:
    return psycopg.connect(
        dbname=os.environ["DB_NAME"],
        user=os.environ["DB_USERNAME"],
        password=os.environ["DB_PASSWORD"],
        host=os.getenv("DB_HOST", "localhost"),
        port=int(os.getenv("DB_PORT", "5432")),
        connect_timeout=int(os.getenv("DB_CONNECT_TIMEOUT", "2")),
    )


def check_database() -> bool:
    with get_connection() as conn, conn.cursor() as cur:
        cur.execute("SELECT 1")
        row = cur.fetchone()
    return row is not None and row[0] == 1


def get_candidate_posts(user_id: str, limit: int = 200) -> list[Post]:
    query = """
        SELECT p.id, p.user_id, p.like_count, p.dislike_count, p.view_count,
               p.created_at, p.content,
               EXISTS (
                   SELECT 1 FROM follows f
                   WHERE f.follower_id = %s::bigint AND f.followed_id = p.user_id
               ) AS from_followed
        FROM posts p
        WHERE p.deleted_at IS NULL
          AND p.type = 'NORMAL'
          AND p.created_at >= NOW() - INTERVAL '7 days'
        ORDER BY from_followed DESC,
                 (p.like_count + p.view_count) DESC,
                 p.created_at DESC,
                 p.id DESC
        LIMIT %s
    """
    with get_connection() as conn, conn.cursor() as cur:
        cur.execute(query, (user_id, limit))
        rows = cur.fetchall()

    return [
        Post(
            post_id=str(row[0]),
            author_id=str(row[1]),
            like_count=row[2] or 0,
            dislike_count=row[3] or 0,
            view_count=row[4] or 0,
            created_at=row[5],
            content=row[6],
            from_followed=bool(row[7]),
        )
        for row in rows
    ]


def get_liked_post_contents(user_id: str, limit: int = 20) -> list[str]:
    query = """
        SELECT p.content
        FROM reactions r
        JOIN posts p ON p.id = r.post_id
        WHERE r.user_id = %s::bigint
          AND r.reaction_type = 1
          AND p.deleted_at IS NULL
          AND p.content IS NOT NULL
          AND btrim(p.content) <> ''
        ORDER BY r.created_at DESC
        LIMIT %s
    """
    with get_connection() as conn, conn.cursor() as cur:
        cur.execute(query, (user_id, limit))
        rows = cur.fetchall()

    return [row[0] for row in rows]


def get_author_interaction_weights(
    user_id: str,
    window_days: int = AFFINITY_WINDOW_DAYS,
    view_weight: float = VIEW_INTERACTION_WEIGHT,
    now: datetime | None = None,
) -> dict[str, float]:
    cutoff = (now or datetime.now(timezone.utc)) - timedelta(days=window_days)
    query = """
        SELECT COALESCE(
                   CASE WHEN e.type = 'CREATE_COMMENT' THEN parent.user_id END,
                   CASE WHEN e.type IN ('REPOST_POST', 'QUOTE_POST')
                        THEN target.user_id END,
                   p.user_id
               ) AS author_id,
               SUM(
                   CASE WHEN e.type = 'VIEW_POST'
                        THEN %s::double precision
                        ELSE 1.0 END
               ) AS interaction_weight
        FROM event_logs e
        JOIN posts p ON p.id = e.post_id
        LEFT JOIN posts parent ON parent.id = p.parent_id
        LEFT JOIN posts target ON target.id = p.repost_of_id
        WHERE e.user_id = %s::bigint
          AND e.created_at >= %s
          AND e.type IN (
              'VIEW_POST', 'LIKE_POST', 'CREATE_COMMENT',
              'REPOST_POST', 'QUOTE_POST'
          )
        GROUP BY author_id
    """
    with get_connection() as conn, conn.cursor() as cur:
        cur.execute(query, (view_weight, user_id, cutoff))
        rows = cur.fetchall()

    return {
        str(author_id): float(weight)
        for author_id, weight in rows
        if author_id is not None and weight is not None
    }
