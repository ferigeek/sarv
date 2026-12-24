import math
import unittest
from datetime import datetime, timedelta, timezone

from scoring import (
    PostFeatures,
    normalize_content_scores,
    rank_posts,
    score_post,
)

UTC = timezone.utc
NOW = datetime(2026, 1, 10, 12, 0, tzinfo=UTC)


def post(
    post_id: str = "1",
    *,
    age_hours: float = 0,
    likes: int = 0,
    dislikes: int = 0,
    views: int = 0,
    followed: bool = False,
    content_relevance: float = 0,
    author_affinity: float = 0,
) -> PostFeatures:
    return PostFeatures(
        post_id=post_id,
        like_count=likes,
        dislike_count=dislikes,
        view_count=views,
        created_at=NOW - timedelta(hours=age_hours),
        from_followed=followed,
        content_relevance=content_relevance,
        author_affinity=author_affinity,
    )


class ScorePostTest(unittest.TestCase):
    def test_zero_engagement_new_post_still_has_recency_score(self):
        self.assertGreater(score_post(post(), NOW), 0)

    def test_newer_post_scores_higher_than_older_post(self):
        newer = score_post(post(age_hours=1), NOW)
        older = score_post(post(age_hours=72), NOW)
        self.assertGreater(newer, older)

    def test_likes_improve_score_and_dislikes_reduce_it(self):
        liked = score_post(post(likes=10), NOW)
        neutral = score_post(post(), NOW)
        disliked = score_post(post(likes=10, dislikes=10), NOW)
        self.assertGreater(liked, neutral)
        self.assertLess(disliked, liked)

    def test_views_contribute_to_popularity(self):
        viewed = score_post(post(views=20), NOW)
        unviewed = score_post(post(), NOW)
        self.assertGreater(viewed, unviewed)

    def test_personal_and_social_signals_increase_score(self):
        base = score_post(post(), NOW)
        signals = score_post(
            post(
                followed=True,
                content_relevance=1,
                author_affinity=1,
            ),
            NOW,
        )
        self.assertGreater(signals, base)

    def test_score_stays_bounded(self):
        score = score_post(
            post(
                likes=1_000_000,
                views=1_000_000,
                content_relevance=50,
                author_affinity=50,
            ),
            NOW,
        )
        self.assertGreaterEqual(score, 0)
        self.assertLessEqual(score, 1)


class NormalizeContentScoresTest(unittest.TestCase):
    def test_empty_scores_are_neutral(self):
        self.assertEqual(normalize_content_scores([]), [])

    def test_single_or_constant_scores_are_neutral(self):
        self.assertEqual(normalize_content_scores([0.2]), [0.0])
        self.assertEqual(normalize_content_scores([0.2, 0.2]), [0.0, 0.0])

    def test_scores_are_scaled_without_changing_order(self):
        normalized = normalize_content_scores([0.1, 0.3, 0.2])
        self.assertAlmostEqual(normalized[0], 0.0)
        self.assertAlmostEqual(normalized[1], 1.0)
        self.assertAlmostEqual(normalized[2], 0.5)

    def test_invalid_scores_are_neutral(self):
        normalized = normalize_content_scores([0.1, None, math.nan, 0.2])
        self.assertEqual(normalized, [0.0, 0.0, 0.0, 1.0])


class RankPostsTest(unittest.TestCase):
    def test_posts_are_sorted_by_computed_score(self):
        lower = post("1", likes=1)
        higher = post("2", likes=20)
        ranked = rank_posts([lower, higher], [0.0, 0.0], NOW)
        self.assertEqual([item[0].post_id for item in ranked], ["2", "1"])
        self.assertGreaterEqual(ranked[0][1], ranked[1][1])

    def test_ties_are_stable_by_creation_time_then_id(self):
        older = post("1", age_hours=2)
        newer_a = post("2", age_hours=1)
        newer_b = post("3", age_hours=1)
        ranked = rank_posts([older, newer_a, newer_b], [0, 0, 0], NOW)
        self.assertEqual([item[0].post_id for item in ranked], ["3", "2", "1"])

    def test_content_scores_are_attached_to_posts(self):
        first = post("1")
        second = post("2")
        rank_posts([first, second], [0.25, 0.75], NOW)
        self.assertEqual(first.content_relevance, 0.25)
        self.assertEqual(second.content_relevance, 0.75)

    def test_mismatched_lengths_are_rejected(self):
        with self.assertRaises(ValueError):
            rank_posts([post()], [0.1, 0.2], NOW)


if __name__ == "__main__":
    unittest.main()
