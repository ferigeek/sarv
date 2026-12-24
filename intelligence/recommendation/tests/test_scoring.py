import math
import unittest
from datetime import datetime, timedelta, timezone

from scoring import (
    AUTHOR_WEIGHT,
    CONTENT_WEIGHT,
    FOLLOW_WEIGHT,
    POPULARITY_WEIGHT,
    RECENCY_WEIGHT,
    Post,
    calculate_author_affinity,
    normalize_scores,
    rank_posts,
    score_post,
)

UTC = timezone.utc
NOW = datetime(2026, 1, 10, 12, 0, tzinfo=UTC)


def post(
    post_id: str = "1",
    *,
    likes: int = 0,
    dislikes: int = 0,
    views: int = 0,
    age_hours: float = 0,
    from_followed: bool = False,
    author_affinity: float = 0.0,
) -> Post:
    return Post(
        post_id=post_id,
        like_count=likes,
        dislike_count=dislikes,
        view_count=views,
        created_at=NOW - timedelta(hours=age_hours),
        from_followed=from_followed,
        author_affinity=author_affinity,
    )


class ScoringTest(unittest.TestCase):
    def test_normalize_scores_scales_to_unit_range(self):
        self.assertEqual(normalize_scores([2.0, 4.0, 6.0]), [0.0, 0.5, 1.0])

    def test_normalize_scores_handles_equal_and_empty_inputs(self):
        self.assertEqual(normalize_scores([3.0, 3.0]), [0.0, 0.0])
        self.assertEqual(normalize_scores([]), [])

    def test_content_score_adds_content_weight(self):
        without_content = score_post(post(age_hours=1000), 0.0, NOW)
        with_content = score_post(post(age_hours=1000), 1.0, NOW)
        self.assertAlmostEqual(with_content - without_content, CONTENT_WEIGHT, places=6)

    def test_author_affinity_adds_weight_and_is_clamped(self):
        plain = score_post(post(age_hours=1000), 0.0, NOW)
        related = score_post(post(age_hours=1000, author_affinity=1.0), 0.0, NOW)
        clamped = score_post(post(age_hours=1000, author_affinity=5.0), 0.0, NOW)
        self.assertAlmostEqual(related - plain, AUTHOR_WEIGHT, places=6)
        self.assertAlmostEqual(clamped, related, places=6)

    def test_author_affinity_normalizes_interactions_per_user(self):
        affinity = calculate_author_affinity({"1": 9.0, "2": 1.0})
        total = 10.0
        self.assertAlmostEqual(affinity["1"], math.log1p(9.0) / math.log1p(total), places=6)
        self.assertAlmostEqual(affinity["2"], math.log1p(1.0) / math.log1p(total), places=6)
        self.assertGreater(affinity["1"], affinity["2"])
        self.assertGreater(affinity["2"], 0.0)

    def test_author_affinity_ignores_empty_and_nonpositive_weights(self):
        self.assertEqual(calculate_author_affinity({}), {})
        self.assertEqual(calculate_author_affinity({"1": 0.0, "2": -1.0}), {})

    def test_author_affinity_is_bounded_by_total_user_engagement(self):
        single_author = calculate_author_affinity({"1": 1.0})
        mixed_engagement = calculate_author_affinity({"1": 1.0, "2": 9.0})
        self.assertAlmostEqual(single_author["1"], 1.0, places=6)
        self.assertLess(mixed_engagement["1"], single_author["1"])
        self.assertGreater(mixed_engagement["2"], mixed_engagement["1"])

    def test_followed_author_adds_follow_weight(self):
        plain = score_post(post(age_hours=1000), 0.0, NOW)
        followed = score_post(post(age_hours=1000, from_followed=True), 0.0, NOW)
        self.assertAlmostEqual(followed - plain, FOLLOW_WEIGHT, places=6)

    def test_recency_halves_after_half_life(self):
        fresh = score_post(post(age_hours=0), 0.0, NOW)
        old = score_post(post(age_hours=48), 0.0, NOW)
        self.assertAlmostEqual(old, 0.5 * fresh, places=6)

    def test_popularity_is_capped_and_subtracts_dislikes(self):
        popular = score_post(post(likes=1000), 0.0, NOW)
        disliked = score_post(post(likes=1000, dislikes=1000), 0.0, NOW)
        recency_only = score_post(post(), 0.0, NOW)
        self.assertAlmostEqual(popular - recency_only, POPULARITY_WEIGHT, places=6)
        self.assertAlmostEqual(disliked, recency_only, places=6)

    def test_rank_posts_orders_by_score_with_stable_tie_breakers(self):
        older = post("1", age_hours=2)
        newer = post("2", age_hours=1)
        ranked = rank_posts([older, newer], content_scores=[0.0, 0.0], now=NOW)
        self.assertEqual([item.post_id for item, _ in ranked], ["2", "1"])

    def test_rank_posts_uses_content_scores_and_rejects_length_mismatch(self):
        first = post("1")
        second = post("2")
        ranked = rank_posts([first, second], [0.0, 1.0], now=NOW)
        self.assertEqual(ranked[0][0].post_id, "2")
        with self.assertRaises(ValueError):
            rank_posts([first], [0.0, 1.0], now=NOW)

    def test_weights_sum_to_one(self):
        total = (
            CONTENT_WEIGHT
            + AUTHOR_WEIGHT
            + FOLLOW_WEIGHT
            + RECENCY_WEIGHT
            + POPULARITY_WEIGHT
        )
        self.assertAlmostEqual(total, 1.0)
        self.assertTrue(math.isfinite(total))


if __name__ == "__main__":
    unittest.main()
