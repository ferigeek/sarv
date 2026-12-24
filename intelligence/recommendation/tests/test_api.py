import unittest
from datetime import datetime, timezone
from unittest.mock import patch

from fastapi.testclient import TestClient

import main
from candidate import CandidateSet
from scoring import PostFeatures

UTC = timezone.utc
NOW = datetime(2026, 1, 10, 12, 0, tzinfo=UTC)
client = TestClient(main.app)


def post(post_id: str, content: str, likes: int = 0) -> PostFeatures:
    return PostFeatures(
        post_id=post_id,
        author_id="10",
        like_count=likes,
        dislike_count=0,
        view_count=0,
        created_at=NOW,
        content=content,
    )


def candidate_set() -> CandidateSet:
    return CandidateSet(
        posts=[
            post("1", "sports"),
            post("2", "cooking"),
            post("3", "music"),
        ],
        history_contents=["liked cooking post"],
    )


class StubModel:
    def score(self, history, candidate_texts):
        return [0.1, 0.9, 0.5]


class FailingModel:
    def score(self, history, candidate_texts):
        raise RuntimeError("model unavailable")


class FeedApiTest(unittest.TestCase):
    @patch.object(main, "CONTENT_MODEL", StubModel())
    @patch.object(main, "CandidateGenerator")
    def test_feed_uses_personalized_order_and_paginates(self, generator):
        generator.return_value.generate_candidates.return_value = candidate_set()

        response = client.get("/feed", params={"user_id": "7", "page": 0, "size": 2})

        self.assertEqual(response.status_code, 200)
        body = response.json()
        self.assertEqual(body["user_id"], "7")
        self.assertEqual(body["total"], 3)
        self.assertEqual(body["page"], 0)
        self.assertEqual(body["size"], 2)
        self.assertEqual([item["post_id"] for item in body["posts"]], ["2", "3"])
        self.assertGreaterEqual(body["posts"][0]["score"], body["posts"][1]["score"])
        generator.assert_called_once_with("7")

    @patch.object(main, "CONTENT_MODEL", StubModel())
    @patch.object(main, "CandidateGenerator")
    def test_second_page_continues_the_same_ranking(self, generator):
        generator.return_value.generate_candidates.return_value = candidate_set()

        response = client.get("/feed", params={"user_id": "7", "page": 1, "size": 2})

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            [item["post_id"] for item in response.json()["posts"]],
            ["1"],
        )

    @patch.object(main, "CONTENT_MODEL", None)
    @patch.object(main, "CandidateGenerator")
    def test_missing_model_falls_back_to_social_ranking(self, generator):
        generator.return_value.generate_candidates.return_value = CandidateSet(
            posts=[post("1", "one"), post("2", "two", likes=20)],
            history_contents=[],
        )

        response = client.get("/feed", params={"user_id": "7"})

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            [item["post_id"] for item in response.json()["posts"]],
            ["2", "1"],
        )

    @patch.object(main, "CONTENT_MODEL", FailingModel())
    @patch.object(main, "CandidateGenerator")
    def test_model_failure_does_not_break_feed(self, generator):
        generator.return_value.generate_candidates.return_value = candidate_set()

        with self.assertLogs(main.logger, level="ERROR"):
            response = client.get("/feed", params={"user_id": "7"})

        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(response.json()["posts"]), 3)

    @patch.object(main, "CandidateGenerator")
    def test_invalid_pagination_is_rejected(self, generator):
        response = client.get("/feed", params={"user_id": "7", "size": 101})
        self.assertEqual(response.status_code, 422)
        generator.assert_not_called()

    def test_health_reports_model_state(self):
        with patch.object(main, "CONTENT_MODEL", StubModel()):
            response = client.get("/health")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {"status": "ok", "model_loaded": True})


if __name__ == "__main__":
    unittest.main()
