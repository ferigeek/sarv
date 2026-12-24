import unittest
from datetime import datetime, timezone
from unittest.mock import patch

from fastapi.testclient import TestClient

import main
from scoring import Post

UTC = timezone.utc
NOW = datetime(2026, 1, 10, 12, 0, tzinfo=UTC)
client = TestClient(main.app)


def post(
    post_id: str,
    content: str = "",
    likes: int = 0,
    followed: bool = False,
    author_id: str = "10",
) -> Post:
    return Post(
        post_id=post_id,
        like_count=likes,
        dislike_count=0,
        view_count=0,
        created_at=NOW,
        content=content,
        from_followed=followed,
        author_id=author_id,
    )


class StubModel:
    def score(self, history, candidate_texts):
        return [0.1, 0.9, 0.5]


class FailingModel:
    def score(self, history, candidate_texts):
        raise RuntimeError("model unavailable")


class FeedApiTest(unittest.TestCase):
    @patch.object(main, "get_liked_post_contents", return_value=["liked cooking post"])
    @patch.object(main, "get_author_interaction_weights", return_value={})
    @patch.object(main, "get_candidate_posts")
    @patch.object(main, "MODEL", StubModel())
    def test_feed_uses_model_order_and_paginates(self, candidates, _weights, _history):
        candidates.return_value = [
            post("1", "sports"),
            post("2", "cooking"),
            post("3", "music"),
        ]

        response = client.get("/feed", params={"user_id": "7", "page": 0, "size": 2})

        self.assertEqual(response.status_code, 200)
        body = response.json()
        self.assertEqual(body["user_id"], "7")
        self.assertEqual(body["total"], 3)
        self.assertEqual(body["page"], 0)
        self.assertEqual(body["size"], 2)
        self.assertEqual([item["post_id"] for item in body["posts"]], ["2", "3"])
        self.assertGreaterEqual(body["posts"][0]["score"], body["posts"][1]["score"])
        candidates.assert_called_once_with("7")

        second_page = client.get("/feed", params={"user_id": "7", "page": 1, "size": 2})
        self.assertEqual(
            [item["post_id"] for item in second_page.json()["posts"]],
            ["1"],
        )

    @patch.object(main, "get_liked_post_contents", return_value=[])
    @patch.object(main, "get_author_interaction_weights", return_value={})
    @patch.object(main, "get_candidate_posts")
    @patch.object(main, "MODEL", StubModel())
    def test_missing_history_uses_social_ranking(self, candidates, _weights, _history):
        candidates.return_value = [
            post("1", "one"),
            post("2", "two", likes=20),
            post("3", "three", followed=True),
        ]

        response = client.get("/feed", params={"user_id": "7"})

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            [item["post_id"] for item in response.json()["posts"]],
            ["3", "2", "1"],
        )

    @patch.object(main, "get_liked_post_contents", return_value=["liked cooking post"])
    @patch.object(main, "get_author_interaction_weights", return_value={})
    @patch.object(main, "get_candidate_posts")
    @patch.object(main, "MODEL", None)
    def test_missing_model_falls_back_to_social_ranking(self, candidates, _weights, _history):
        candidates.return_value = [
            post("1", "one"),
            post("2", "two", likes=20),
        ]

        response = client.get("/feed", params={"user_id": "7"})

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            [item["post_id"] for item in response.json()["posts"]],
            ["2", "1"],
        )

    @patch.object(main, "get_liked_post_contents", return_value=["liked cooking post"])
    @patch.object(main, "get_author_interaction_weights", return_value={})
    @patch.object(main, "get_candidate_posts")
    @patch.object(main, "MODEL", FailingModel())
    def test_model_failure_does_not_break_feed(self, candidates, _weights, _history):
        candidates.return_value = [
            post("1", "sports"),
            post("2", "cooking", likes=10),
        ]

        with self.assertLogs(main.logger, level="ERROR"):
            response = client.get("/feed", params={"user_id": "7"})

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            [item["post_id"] for item in response.json()["posts"]],
            ["2", "1"],
        )

    @patch.object(main, "get_candidate_posts")
    def test_invalid_pagination_is_rejected(self, candidates):
        response = client.get("/feed", params={"user_id": "7", "size": 101})
        self.assertEqual(response.status_code, 422)
        candidates.assert_not_called()

    @patch.object(main, "get_candidate_posts")
    def test_invalid_user_id_is_rejected(self, candidates):
        response = client.get("/feed", params={"user_id": "not-a-number"})
        self.assertEqual(response.status_code, 422)
        candidates.assert_not_called()

    @patch.object(main, "get_liked_post_contents", return_value=[])
    @patch.object(main, "get_author_interaction_weights", return_value={"20": 5.0})
    @patch.object(main, "get_candidate_posts")
    @patch.object(main, "MODEL", None)
    def test_author_interactions_boost_ranking(self, candidates, _weights, _history):
        candidates.return_value = [
            post("1", author_id="10"),
            post("2", author_id="20"),
        ]

        response = client.get("/feed", params={"user_id": "7"})

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            [item["post_id"] for item in response.json()["posts"]],
            ["2", "1"],
        )

    def test_health_reports_model_state(self):
        with (
            patch.object(main, "MODEL", StubModel()),
            patch.object(main, "check_database", return_value=True),
        ):
            response = client.get("/health")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {"status": "ok", "model_loaded": True})

        with (
            patch.object(main, "MODEL", None),
            patch.object(main, "check_database", return_value=True),
        ):
            response = client.get("/health")
        self.assertEqual(response.json(), {"status": "ok", "model_loaded": False})

    def test_health_fails_when_database_is_unavailable(self):
        with (
            patch.object(main, "MODEL", StubModel()),
            patch.object(main, "check_database", return_value=False),
        ):
            response = client.get("/health")
        self.assertEqual(response.status_code, 503)


if __name__ == "__main__":
    unittest.main()
