import unittest
from datetime import datetime, timedelta, timezone

from fastapi.testclient import TestClient

from app.db import get_core_db
from app.dependencies import get_current_user
from app.main import app
from app.reports.feed_viewing_time import feed_viewing_time_report
from fakes import FakeSession, current_user

UTC = timezone.utc
START = datetime(2026, 1, 1, tzinfo=UTC)
END = START + timedelta(hours=2)


class FeedViewingTimeReportTest(unittest.TestCase):
    def test_builds_overall_and_zero_filled_bucket_averages(self) -> None:
        db = FakeSession(
            (2, 10000),
            [(START, 1, 4000)],
        )

        result = feed_viewing_time_report(db, START, END, "1h")

        self.assertEqual(result.overall.samples, 2)
        self.assertEqual(result.overall.average_duration_ms, 5000)
        self.assertEqual(len(result.buckets), 2)
        self.assertEqual(result.buckets[0].average_duration_ms, 4000)
        self.assertEqual(result.buckets[0].samples, 1)
        self.assertIsNone(result.buckets[1].average_duration_ms)
        self.assertEqual(result.buckets[1].samples, 0)

    def test_empty_range_has_null_average(self) -> None:
        result = feed_viewing_time_report(
            FakeSession((0, 0), []), START, END, "1h"
        )
        self.assertIsNone(result.overall.average_duration_ms)
        self.assertEqual(result.overall.samples, 0)


class FeedViewingTimeEndpointTest(unittest.TestCase):
    def setUp(self) -> None:
        self.db = FakeSession((1, 4000), [(START, 1, 4000)])
        app.dependency_overrides[get_core_db] = lambda: self.db
        app.dependency_overrides[get_current_user] = current_user
        self.client = TestClient(app)

    def tearDown(self) -> None:
        app.dependency_overrides.clear()

    def test_returns_report(self) -> None:
        response = self.client.get(
            "/api/analytics/feed-viewing-time",
            params={
                "start_time": START.isoformat(),
                "end_time": END.isoformat(),
                "interval": "1h",
            },
        )
        self.assertEqual(response.status_code, 200)
        body = response.json()
        self.assertEqual(body["overall"]["average_duration_ms"], 4000)
        self.assertEqual(len(body["buckets"]), 2)

    def test_requires_authentication(self) -> None:
        app.dependency_overrides.pop(get_current_user)
        response = self.client.get(
            "/api/analytics/feed-viewing-time",
            params={
                "start_time": START.isoformat(),
                "end_time": END.isoformat(),
            },
        )
        self.assertEqual(response.status_code, 401)


if __name__ == "__main__":
    unittest.main()
