import copy
import unittest
from datetime import datetime, timedelta, timezone
from unittest.mock import patch

from fastapi.testclient import TestClient

from app.cache import CacheUnavailable, get_cache
from app.config import settings
from app.db import get_core_db
from app.dependencies import get_current_user
from app.errors import ReportValidationError
from app.main import app
from app.reports.topics import topics_report
from fakes import FakeSession, current_user

UTC = timezone.utc
START = datetime(2026, 1, 1, tzinfo=UTC)
END = START + timedelta(days=1)


class FakeJsonCache:
    def __init__(self) -> None:
        self.entries: dict[str, dict] = {}
        self.ttls: dict[str, int] = {}
        self.read_error = False
        self.write_error = False

    def get(self, key: str) -> dict | None:
        if self.read_error:
            raise CacheUnavailable
        return copy.deepcopy(self.entries.get(key))

    def set(self, key: str, value: dict, ttl: int) -> None:
        if self.write_error:
            raise CacheUnavailable
        self.entries[key] = copy.deepcopy(value)
        self.ttls[key] = ttl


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
        self.cache = FakeJsonCache()
        app.dependency_overrides[get_core_db] = lambda: self.db
        app.dependency_overrides[get_cache] = lambda: self.cache
        app.dependency_overrides[get_current_user] = current_user
        self.client = TestClient(app)

    def tearDown(self) -> None:
        app.dependency_overrides.clear()

    def _request(self, limit: int = 5):
        return self.client.get(
            "/api/analytics/topics",
            params={
                "start_time": START.isoformat(),
                "end_time": END.isoformat(),
                "limit": limit,
            },
        )

    def test_returns_topics(self) -> None:
        response = self._request()

        self.assertEqual(response.status_code, 200)
        body = response.json()
        self.assertEqual(body["limit"], 5)
        self.assertEqual(body["post_count"], 2)
        self.assertEqual(body["topics"][0]["term"], "redis")
        self.assertIn("Dominant topics", body["summary"])

    def test_first_request_is_cached_and_second_is_a_hit(self) -> None:
        first = self._request()
        second = self._request()

        self.assertEqual(first.headers["X-Cache"], "MISS")
        self.assertEqual(second.headers["X-Cache"], "HIT")
        self.assertEqual(first.json(), second.json())
        self.assertEqual(len(self.db.queries), 1)
        self.assertEqual(len(self.cache.entries), 1)
        self.assertTrue(
            all(
                ttl == settings.analytics_topics_cache_ttl_seconds
                for ttl in self.cache.ttls.values()
            )
        )

    def test_cache_key_changes_with_limit(self) -> None:
        self.db = FakeSession([("redis python",)], [("redis python",)])

        first = self._request(limit=5)
        second = self._request(limit=6)

        self.assertEqual(first.headers["X-Cache"], "MISS")
        self.assertEqual(second.headers["X-Cache"], "MISS")
        self.assertEqual(len(self.cache.entries), 2)
        self.assertEqual(len(self.db.queries), 2)

    def test_malformed_cache_entry_is_recomputed(self) -> None:
        self.db = FakeSession([("redis python",)], [("redis python",)])
        first = self._request()
        key = next(iter(self.cache.entries))
        self.cache.entries[key] = {"unexpected": "response"}

        second = self._request()

        self.assertEqual(first.headers["X-Cache"], "MISS")
        self.assertEqual(second.headers["X-Cache"], "MISS")
        self.assertEqual(len(self.db.queries), 2)

    def test_read_failure_bypasses_cache(self) -> None:
        self.cache.read_error = True

        response = self._request()

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.headers["X-Cache"], "BYPASS")
        self.assertEqual(len(self.db.queries), 1)
        self.assertEqual(self.cache.entries, {})

    def test_write_failure_bypasses_cache(self) -> None:
        self.cache.write_error = True

        response = self._request()

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.headers["X-Cache"], "BYPASS")
        self.assertEqual(len(self.db.queries), 1)
        self.assertEqual(self.cache.entries, {})

    def test_limit_above_max_maps_to_422(self) -> None:
        response = self._request(limit=51)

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

        response = self._request()

        self.assertEqual(response.status_code, 401)

    def test_public_hot_topics_needs_no_admin_auth_and_uses_fixed_window(
        self,
    ) -> None:
        app.dependency_overrides.pop(get_current_user)

        with patch(
            "app.routers.topics._utcnow",
            return_value=datetime(2026, 1, 8, 12, 3, 45, tzinfo=UTC),
        ):
            response = self.client.get(
                "/api/analytics/public/topics",
                params={"start_time": START.isoformat(), "limit": 50},
            )

        self.assertEqual(response.status_code, 200)
        body = response.json()
        self.assertEqual(body["limit"], 5)
        self.assertEqual(
            body["start_time"],
            "2026-01-01T12:00:00Z",
        )
        self.assertEqual(
            body["end_time"],
            "2026-01-08T12:00:00Z",
        )
        self.assertEqual(response.headers["X-Cache"], "MISS")

    def test_public_hot_topics_reuses_one_cache_entry_within_bucket(self) -> None:
        app.dependency_overrides.pop(get_current_user)

        with patch(
            "app.routers.topics._utcnow",
            return_value=datetime(2026, 1, 8, 12, 3, 45, tzinfo=UTC),
        ):
            first = self.client.get("/api/analytics/public/topics")
            second = self.client.get("/api/analytics/public/topics")

        self.assertEqual(first.headers["X-Cache"], "MISS")
        self.assertEqual(second.headers["X-Cache"], "HIT")
        self.assertEqual(first.json(), second.json())
        self.assertEqual(len(self.cache.entries), 1)
        self.assertEqual(len(self.db.queries), 1)


if __name__ == "__main__":
    unittest.main()
