import unittest
from contextlib import contextmanager
from datetime import datetime, timezone
from unittest.mock import patch

from candidate import (
    CandidateGenerator,
    calculate_author_affinity,
    merge_candidate_posts,
)
from scoring import PostFeatures

UTC = timezone.utc
NOW = datetime(2026, 1, 10, 12, 0, tzinfo=UTC)


def post(post_id: str, author_id: str = "10", followed: bool = False) -> PostFeatures:
    return PostFeatures(
        post_id=post_id,
        author_id=author_id,
        like_count=1,
        dislike_count=0,
        view_count=2,
        created_at=NOW,
        from_followed=followed,
        content=f"content {post_id}",
    )


class MergeCandidatePostsTest(unittest.TestCase):
    def test_duplicates_are_removed_preserving_first_seen_order(self):
        merged = merge_candidate_posts(
            [
                [post("1"), post("2")],
                [post("2"), post("3")],
            ]
        )
        self.assertEqual([item.post_id for item in merged], ["1", "2", "3"])

    def test_followed_flag_survives_duplicate_from_trending(self):
        merged = merge_candidate_posts(
            [
                [post("1", followed=False)],
                [post("1", followed=True)],
            ]
        )
        self.assertTrue(merged[0].from_followed)

    def test_follower_posts_do_not_gain_follow_boost(self):
        merged = merge_candidate_posts([[post("1", followed=False)]])
        self.assertFalse(merged[0].from_followed)


class AuthorAffinityTest(unittest.TestCase):
    def test_affinity_is_normalized_between_zero_and_one(self):
        affinity = calculate_author_affinity({"1": 10, "2": 1})
        self.assertGreater(affinity["1"], affinity["2"])
        self.assertLessEqual(max(affinity.values()), 1.0)
        self.assertGreaterEqual(min(affinity.values()), 0.0)

    def test_no_interactions_produce_no_affinity(self):
        self.assertEqual(calculate_author_affinity({}), {})
        self.assertEqual(calculate_author_affinity({"1": 0}), {})


class FakeCursor:
    def __init__(self):
        self._rows = []

    def __enter__(self):
        return self

    def __exit__(self, exc_type, exc, traceback):
        return False

    def execute(self, query, params):
        if "ORDER BY (like_count + view_count)" in query:
            self._rows = [
                ("1", 10, 5, 0, 8, NOW, "trending"),
                ("2", 11, 2, 0, 4, NOW, "other"),
            ]
        elif "JOIN follows f ON p.user_id = f.followed_id" in query:
            self._rows = [("1", 10, 5, 0, 8, NOW, "trending")]
        elif "JOIN follows f ON p.user_id = f.follower_id" in query:
            self._rows = []
        elif "FROM reactions r" in query:
            self._rows = [("liked sports post",), ("liked music post",)]
        elif "FROM event_logs e" in query:
            self._rows = [("10", 3.1)]
        else:
            raise AssertionError(f"Unexpected query: {query}")

    def fetchall(self):
        return self._rows


class FakeConnection:
    def cursor(self):
        return FakeCursor()


@contextmanager
def fake_connection():
    yield FakeConnection()


class CandidateGeneratorTest(unittest.TestCase):
    @patch("candidate.get_connection", fake_connection)
    def test_generation_returns_chronological_history_and_author_affinity(self):
        candidate_set = CandidateGenerator("7").generate_candidates()

        self.assertEqual([post.post_id for post in candidate_set.posts], ["1", "2"])
        self.assertTrue(candidate_set.posts[0].from_followed)
        self.assertEqual(candidate_set.posts[0].author_affinity, 1.0)
        self.assertEqual(candidate_set.posts[1].author_affinity, 0.0)
        self.assertEqual(
            candidate_set.history_contents,
            ["liked music post", "liked sports post"],
        )


if __name__ == "__main__":
    unittest.main()
