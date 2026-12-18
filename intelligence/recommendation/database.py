import os

import psycopg

from scoring import Post


def get_connection() -> psycopg.Connection:
    return psycopg.connect(
        dbname=os.environ["DB_NAME"],
        user=os.environ["DB_USERNAME"],
        password=os.environ["DB_PASSWORD"],
        host=os.getenv("DB_HOST", "localhost"),
        port=int(os.getenv("DB_PORT", "5432")),
    )


def get_candidate_posts(user_id: str, limit: int = 200) -> list[Post]:
    query = """
        SELECT p.id, p.like_count, p.dislike_count, p.view_count,
               p.created_at, p.content,
               EXISTS (
                   SELECT 1 FROM follows f
                   WHERE f.follower_id::text = %s AND f.followed_id = p.user_id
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
            like_count=row[1] or 0,
            dislike_count=row[2] or 0,
            view_count=row[3] or 0,
            created_at=row[4],
            content=row[5],
            from_followed=bool(row[6]),
        )
        for row in rows
    ]


def get_liked_post_contents(user_id: str, limit: int = 20) -> list[str]:
    query = """
        SELECT p.content
        FROM reactions r
        JOIN posts p ON p.id = r.post_id
        WHERE r.user_id::text = %s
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
