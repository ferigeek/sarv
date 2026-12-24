import unittest
from datetime import datetime, timedelta, timezone

from fastapi.testclient import TestClient

from app.db import get_core_db
from app.dependencies import get_current_user
from app.errors import ReportValidationError
from app.main import app
from app.reports.viewing_time import viewing_time_report
from fakes import FakeSession, current_user

UTC = timezone.utc
START = datetime(2026, 1, 1, tzinfo=UTC)
END = START + timedelta(hours=2)


class ViewingTimeReportTest(unittest.TestCase):
    def test_builds_overall_source_and_bucket_averages(self) -> None:
        db = FakeSession(
            (2, 10000),
            [("FEED", 1, 4000), ("DETAIL", 1, 6000)],
            [
                (START, "FEED", 1, 4000),
                (START + timedelta(hours=1), "DETAIL", 1, 6000),
            ],
        )

        result = viewing_time_report(db, START, END, "1h", None)

        self.assertEqual(result.overall.samples, 2)
        self.assertEqual(result.overall.average_duration_ms, 5000)
        self.assertEqual(result.by_source["FEED"].average_duration_ms, 4000)
        self.assertEqual(result.by_source["DETAIL"].average_duration_ms, 6000)
        self.assertEqual(result.by_source["UNKNOWN"].samples, 0)
        self.assertIsNone(result.by_source["UNKNOWN"].average_duration_ms)

        self.assertEqual(len(result.buckets), 2)
        self.assertEqual(result.buckets[0].average_duration_ms, 4000)
        self.assertEqual(result.buckets[0].samples, 1)
        self.assertEqual(
            result.buckets[0].by_source["FEED"].average_duration_ms, 4000
        )
        self.assertEqual(result.buckets[1].average_duration_ms, 6000)
        self.assertEqual(result.buckets[1].samples, 1)

    def test_empty_scope_has_null_averages(self) -> None:
        result = viewing_time_report(
            FakeSession((0, 0), [], []), START, END, "1h", None
        )
        self.assertIsNone(result.overall.average_duration_ms)
        self.assertEqual(result.overall.samples, 0)
        self.assertIsNone(result.buckets[0].average_duration_ms)
        self.assertEqual(result.buckets[0].samples, 0)

    def test_rejects_unknown_source(self) -> None:
        with self.assertRaises(ReportValidationError):
            viewing_time_report(FakeSession(), START, END, "1h", "OTHER")


class ViewingTimeEndpointTest(unittest.TestCase):
    def setUp(self) -> None:
        self.db = FakeSession(
            (1, 4000),
            [("FEED", 1, 4000)],
            [(START, "FEED", 1, 4000)],
        )
        app.dependency_overrides[get_core_db] = lambda: self.db
        app.dependency_overrides[get_current_user] = current_user
        self.client = TestClient(app)

    def tearDown(self) -> None:
        app.dependency_overrides.clear()

    def test_returns_report(self) -> None:
        response = self.client.get(
            "/api/analytics/viewing-time",
            params={
                "start_time": START.isoformat(),
                "end_time": END.isoformat(),
                "interval": "1h",
                "source": "FEED",
            },
        )
        self.assertEqual(response.status_code, 200)
        body = response.json()
        self.assertEqual(body["overall"]["average_duration_ms"], 4000)
        self.assertEqual(body["by_source"]["FEED"]["samples"], 1)

    def test_invalid_source_maps_to_422(self) -> None:
        response = self.client.get(
            "/api/analytics/viewing-time",
            params={
                "start_time": START.isoformat(),
                "end_time": END.isoformat(),
                "source": "OTHER",
            },
        )
        self.assertEqual(response.status_code, 422)

    def test_requires_authentication(self) -> None:
        app.dependency_overrides.pop(get_current_user)
        response = self.client.get(
            "/api/analytics/viewing-time",
            params={
                "start_time": START.isoformat(),
                "end_time": END.isoformat(),
            },
        )
        self.assertEqual(response.status_code, 401)


if __name__ == "__main__":
    unittest.main()
