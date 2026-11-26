import unittest
from datetime import datetime, timedelta, timezone

from fastapi.testclient import TestClient

from app.db import get_core_db
from app.dependencies import get_current_user
from app.errors import ReportValidationError
from app.main import app
from app.reports.activity import activity_report
from fakes import FakeSession, current_user

UTC = timezone.utc
START = datetime(2026, 1, 1, tzinfo=UTC)
END = START + timedelta(hours=3)


class ActivityReportTest(unittest.TestCase):
    def test_builds_kpi_buckets_and_busiest_hour(self) -> None:
        db = FakeSession(
            (5,),
            [
                (START, 10, 3),
                (START + timedelta(hours=2), 4, 2),
            ],
            [
                (9, 100, 5),
                (18, 100, 3),
            ],
        )

        result = activity_report(db, START, END, "1h")

        self.assertEqual(result.active_users, 5)
        self.assertEqual(result.interval, "1h")
        self.assertEqual(len(result.buckets), 3)
        self.assertEqual(result.buckets[0].period_start, START)
        self.assertEqual(result.buckets[0].active_users, 3)
        self.assertEqual(result.buckets[0].event_count, 10)
        self.assertEqual(result.buckets[1].active_users, 0)
        self.assertEqual(result.buckets[1].event_count, 0)
        self.assertEqual(result.buckets[2].active_users, 2)
        self.assertEqual(result.buckets[2].event_count, 4)
        self.assertEqual(result.busiest_hour.hour, 9)

    def test_empty_hourly_data_peaks_at_hour_zero(self) -> None:
        db = FakeSession((0,), [], [])
        result = activity_report(db, START, END, "1h")
        self.assertEqual(result.active_users, 0)
        self.assertEqual(result.busiest_hour.hour, 0)
        self.assertEqual(result.busiest_hour.event_count, 0)

    def test_rejects_reversed_range(self) -> None:
        with self.assertRaises(ReportValidationError):
            activity_report(FakeSession(), END, START, "1h")

    def test_rejects_too_many_buckets(self) -> None:
        with self.assertRaises(ReportValidationError):
            activity_report(
                FakeSession(),
                datetime(2026, 1, 1, tzinfo=UTC),
                datetime(2026, 6, 1, tzinfo=UTC),
                "1h",
            )

    def test_rejects_invalid_interval(self) -> None:
        with self.assertRaises(ReportValidationError):
            activity_report(FakeSession(), START, END, "1M")


class ActivityEndpointTest(unittest.TestCase):
    def setUp(self) -> None:
        self.db = FakeSession(
            (5,),
            [(START, 10, 3)],
            [(18, 100, 5)],
        )
        app.dependency_overrides[get_core_db] = lambda: self.db
        app.dependency_overrides[get_current_user] = current_user
        self.client = TestClient(app)

    def tearDown(self) -> None:
        app.dependency_overrides.clear()

    def test_returns_report(self) -> None:
        response = self.client.get(
            "/api/analytics/activity",
            params={
                "start_time": START.isoformat(),
                "end_time": END.isoformat(),
                "interval": "1h",
            },
        )
        self.assertEqual(response.status_code, 200)
        body = response.json()
        self.assertEqual(body["active_users"], 5)
        self.assertEqual(body["busiest_hour"]["hour"], 18)
        self.assertEqual(len(body["buckets"]), 3)

    def test_requires_authentication(self) -> None:
        app.dependency_overrides.pop(get_current_user)
        response = self.client.get(
            "/api/analytics/activity",
            params={
                "start_time": START.isoformat(),
                "end_time": END.isoformat(),
            },
        )
        self.assertEqual(response.status_code, 401)


if __name__ == "__main__":
    unittest.main()
