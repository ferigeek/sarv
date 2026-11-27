import unittest
from datetime import datetime, timedelta, timezone

from fastapi.testclient import TestClient

from app.db import get_core_db
from app.dependencies import get_current_user
from app.errors import ReportValidationError
from app.main import app
from app.reports.topics import topics_report
from fakes import FakeSession, current_user

UTC = timezone.utc
START = datetime(2026, 1, 1, tzinfo=UTC)
END = START + timedelta(days=1)


class TopicsReportTest(unittest.TestCase):
    def test_ranks_terms_by_aggregate_tf_idf(self) -> None:
        db = FakeSession(
            [
                ("sarv redis cache",),
                ("sarv redis",),
                ("kubernetes deployment",),
            ]
        )

        result = topics_report(db, START, END, 20)

        self.assertEqual(result.post_count, 3)
        terms = [topic.term for topic in result.topics]
        self.assertEqual(terms[0], "redis")
        self.assertIn("sarv", terms)
        self.assertIn("deployment", terms)
        self.assertIn("cache", terms)
        scores = [topic.score for topic in result.topics]
        self.assertEqual(scores, sorted(scores, reverse=True))
        self.assertEqual(result.summary, "Dominant topics: redis, sarv, deployment.")

    def test_reports_document_frequency(self) -> None:
        db = FakeSession(
            [
                ("sarv redis",),
                ("sarv redis",),
                ("kubernetes",),
            ]
        )

        result = topics_report(db, START, END, 20)

        frequencies = {
            topic.term: topic.document_frequency for topic in result.topics
        }
        self.assertEqual(frequencies["sarv"], 2)
        self.assertEqual(frequencies["redis"], 2)
        self.assertEqual(frequencies["kubernetes"], 1)

    def test_limits_topics_and_breaks_ties_alphabetically(self) -> None:
        db = FakeSession([("beta alpha",)])

        result = topics_report(db, START, END, 1)

        self.assertEqual(len(result.topics), 1)
        self.assertEqual(result.topics[0].term, "alpha")

    def test_empty_range_returns_no_topics(self) -> None:
        result = topics_report(FakeSession([]), START, END, 20)

        self.assertEqual(result.post_count, 0)
        self.assertEqual(result.topics, [])
        self.assertIn("No post text", result.summary)

    def test_stop_word_only_posts_return_no_topics(self) -> None:
        result = topics_report(FakeSession([("the and",)]), START, END, 20)

        self.assertEqual(result.post_count, 1)
        self.assertEqual(result.topics, [])
        self.assertIn("No post text", result.summary)

    def test_rejects_reversed_range(self) -> None:
        with self.assertRaises(ReportValidationError):
            topics_report(FakeSession(), END, START, 20)

    def test_rejects_limit_out_of_range(self) -> None:
        with self.assertRaises(ReportValidationError):
            topics_report(FakeSession(), START, END, 0)
        with self.assertRaises(ReportValidationError):
            topics_report(FakeSession(), START, END, 51)


class TopicsEndpointTest(unittest.TestCase):
    def setUp(self) -> None:
        self.db = FakeSession([("redis python",), ("redis cache",)])
        app.dependency_overrides[get_core_db] = lambda: self.db
        app.dependency_overrides[get_current_user] = current_user
        self.client = TestClient(app)

    def tearDown(self) -> None:
        app.dependency_overrides.clear()

    def test_returns_topics(self) -> None:
        response = self.client.get(
            "/api/analytics/topics",
            params={
                "start_time": START.isoformat(),
                "end_time": END.isoformat(),
                "limit": 5,
            },
        )

        self.assertEqual(response.status_code, 200)
        body = response.json()
        self.assertEqual(body["limit"], 5)
        self.assertEqual(body["post_count"], 2)
        self.assertEqual(body["topics"][0]["term"], "redis")
        self.assertIn("Dominant topics", body["summary"])

    def test_limit_above_max_maps_to_422(self) -> None:
        response = self.client.get(
            "/api/analytics/topics",
            params={
                "start_time": START.isoformat(),
                "end_time": END.isoformat(),
                "limit": 51,
            },
        )

        self.assertEqual(response.status_code, 422)

    def test_invalid_range_maps_to_422(self) -> None:
        response = self.client.get(
            "/api/analytics/topics",
            params={
                "start_time": END.isoformat(),
                "end_time": START.isoformat(),
            },
        )

        self.assertEqual(response.status_code, 422)

    def test_requires_authentication(self) -> None:
        app.dependency_overrides.pop(get_current_user)

        response = self.client.get(
            "/api/analytics/topics",
            params={
                "start_time": START.isoformat(),
                "end_time": END.isoformat(),
            },
        )

        self.assertEqual(response.status_code, 401)


if __name__ == "__main__":
    unittest.main()
