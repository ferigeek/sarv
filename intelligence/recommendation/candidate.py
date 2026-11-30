import math
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from typing import Iterable, List

from database import get_connection
from scoring import PostFeatures

VIEW_INTERACTION_WEIGHT = 0.1
HISTORY_LIMIT = 20


@dataclass
class CandidateSet:
    posts: List[PostFeatures]
    history_contents: List[str]


class CandidateGenerator:
    def __init__(self, user_id: str):
        self.user_id = user_id
        self.search_span_days = 7
        self.affinity_window_days = 90

    def generate_candidates(self) -> CandidateSet:
        """Return recent candidate posts and the user content history for ranking."""
        with get_connection() as conn:
            candidates = merge_candidate_posts(
                [
                    self._get_trending_posts(conn),
                    self._get_following_posts(conn),
                    self._get_follower_posts(conn),
                ]
            )
            history_contents = self._get_liked_post_contents(conn)
            author_affinity = self._get_author_affinity(conn)

        for post in candidates:
            post.author_affinity = author_affinity.get(post.author_id, 0.0)

        return CandidateSet(posts=candidates, history_contents=history_contents)

    def _get_trending_posts(self, conn) -> List[PostFeatures]:
        cutoff = datetime.now(timezone.utc) - timedelta(days=self.search_span_days)
        query = """
            SELECT id, user_id, like_count, dislike_count, view_count, created_at, content
            FROM posts
            WHERE deleted_at IS NULL
              AND created_at >= %s
              AND type = 'NORMAL'
            ORDER BY (like_count + view_count) DESC, created_at DESC
            LIMIT 100
        """
        return self._query_posts(conn, query, (cutoff,))

    def _get_following_posts(self, conn) -> List[PostFeatures]:
        cutoff = datetime.now(timezone.utc) - timedelta(days=self.search_span_days)
        query = """
            SELECT p.id, p.user_id, p.like_count, p.dislike_count, p.view_count,
                   p.created_at, p.content
            FROM posts p
            JOIN follows f ON p.user_id = f.followed_id
            WHERE f.follower_id = %s
              AND p.deleted_at IS NULL
              AND p.created_at >= %s
              AND p.type = 'NORMAL'
            ORDER BY p.created_at DESC
            LIMIT 50
        """
        return self._query_posts(
            conn,
            query,
            (self.user_id, cutoff),
            from_followed=True,
        )

    def _get_follower_posts(self, conn) -> List[PostFeatures]:
        cutoff = datetime.now(timezone.utc) - timedelta(days=self.search_span_days)
        query = """
            SELECT p.id, p.user_id, p.like_count, p.dislike_count, p.view_count,
                   p.created_at, p.content
            FROM posts p
            JOIN follows f ON p.user_id = f.follower_id
            WHERE f.followed_id = %s
              AND p.deleted_at IS NULL
              AND p.created_at >= %s
              AND p.type = 'NORMAL'
            ORDER BY p.created_at DESC
            LIMIT 50
        """
        return self._query_posts(conn, query, (self.user_id, cutoff))

    def _get_liked_post_contents(self, conn) -> List[str]:
        query = """
            SELECT p.content
            FROM reactions r
            JOIN posts p ON p.id = r.post_id
            WHERE r.user_id = %s
              AND r.reaction_type = 1
              AND p.deleted_at IS NULL
              AND p.content IS NOT NULL
              AND btrim(p.content) <> ''
            ORDER BY r.created_at DESC
            LIMIT %s
        """
        with conn.cursor() as cur:
            cur.execute(query, (self.user_id, HISTORY_LIMIT))
            rows = cur.fetchall()

        # Model features treat the final history item as the most recent.
        return [row[0] for row in reversed(rows)]

    def _get_author_affinity(self, conn) -> dict[str, float]:
        cutoff = datetime.now(timezone.utc) - timedelta(days=self.affinity_window_days)
        query = """
            SELECT COALESCE(
                       CASE WHEN e.type = 'CREATE_COMMENT'
                            THEN parent.user_id END,
                       CASE WHEN e.type IN ('REPOST_POST', 'QUOTE_POST')
                            THEN target.user_id END,
                       p.user_id
                   ) AS author_id,
                   SUM(
                       CASE WHEN e.type = 'VIEW_POST' THEN %s ELSE 1.0 END
                   )::double precision AS interaction_weight
            FROM event_logs e
            JOIN posts p ON p.id = e.post_id
            LEFT JOIN posts parent ON parent.id = p.parent_id
            LEFT JOIN posts target ON target.id = p.repost_of_id
            WHERE e.user_id = %s
              AND e.created_at >= %s
              AND e.type IN (
                  'VIEW_POST', 'LIKE_POST', 'CREATE_COMMENT',
                  'REPOST_POST', 'QUOTE_POST'
              )
            GROUP BY author_id
        """
        with conn.cursor() as cur:
            cur.execute(query, (VIEW_INTERACTION_WEIGHT, self.user_id, cutoff))
            rows = cur.fetchall()

        weights = {str(author_id): float(weight) for author_id, weight in rows}
        return calculate_author_affinity(weights)

    @staticmethod
    def _query_posts(
        conn,
        query: str,
        params: tuple,
        from_followed: bool = False,
    ) -> List[PostFeatures]:
        with conn.cursor() as cur:
            cur.execute(query, params)
            rows = cur.fetchall()

        return [
            PostFeatures(
                post_id=str(row[0]),
                author_id=str(row[1]),
                like_count=row[2],
                dislike_count=row[3],
                view_count=row[4],
                created_at=row[5],
                content=row[6],
                from_followed=from_followed,
            )
            for row in rows
        ]


def merge_candidate_posts(groups: Iterable[List[PostFeatures]]) -> List[PostFeatures]:
    """Deduplicate while preserving source order and merging positive flags."""
    ordered: List[PostFeatures] = []
    by_id: dict[str, PostFeatures] = {}
    for group in groups:
        for post in group:
            existing = by_id.get(post.post_id)
            if existing is None:
                by_id[post.post_id] = post
                ordered.append(post)
                continue
            existing.from_followed = existing.from_followed or post.from_followed
    return ordered


def calculate_author_affinity(weights: dict[str, float]) -> dict[str, float]:
    total = sum(max(weight, 0.0) for weight in weights.values())
    if total <= 0:
        return {}
    denominator = math.log1p(total)
    return {
        author_id: math.log1p(max(weight, 0.0)) / denominator
        for author_id, weight in weights.items()
        if weight > 0
    }
