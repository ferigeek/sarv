import unittest
from datetime import datetime, timedelta, timezone

from fastapi.testclient import TestClient

from app.db import get_core_db
from app.dependencies import get_current_user
from app.errors import ReportValidationError
from app.main import app
from app.reports.peak_hours import peak_hours_report
from fakes import FakeSession, current_user

UTC = timezone.utc
START = datetime(2026, 1, 1, tzinfo=UTC)
END = START + timedelta(days=1)


class PeakHoursReportTest(unittest.TestCase):
    def test_returns_24_zero_filled_hours(self) -> None:
        db = FakeSession([(18, 500, 120)])
        result = peak_hours_report(db, START, END)
        self.assertEqual(result.timezone, "UTC")
        self.assertEqual(len(result.buckets), 24)
        self.assertEqual(result.buckets[0].hour, 0)
        self.assertEqual(result.buckets[0].event_count, 0)
        self.assertEqual(result.buckets[18].event_count, 500)
        self.assertEqual(result.buckets[18].active_users, 120)
        self.assertEqual(result.peak_hour.hour, 18)

    def test_peak_tie_breaks_toward_earlier_hour(self) -> None:
        db = FakeSession([(18, 500, 90), (9, 500, 120)])
        result = peak_hours_report(db, START, END)
        self.assertEqual(result.peak_hour.hour, 9)

    def test_empty_range_peaks_at_hour_zero(self) -> None:
        db = FakeSession([])
        result = peak_hours_report(db, START, END)
        self.assertEqual(result.peak_hour.hour, 0)
        self.assertEqual(result.peak_hour.event_count, 0)
        self.assertEqual(result.peak_hour.active_users, 0)

    def test_rejects_reversed_range(self) -> None:
        with self.assertRaises(ReportValidationError):
            peak_hours_report(FakeSession(), END, START)


class PeakHoursEndpointTest(unittest.TestCase):
    def setUp(self) -> None:
        self.db = FakeSession([(18, 500, 120)])
        app.dependency_overrides[get_core_db] = lambda: self.db
        app.dependency_overrides[get_current_user] = current_user
        self.client = TestClient(app)

    def tearDown(self) -> None:
        app.dependency_overrides.clear()

    def test_returns_report(self) -> None:
        response = self.client.get(
            "/api/analytics/peak-hours",
            params={
                "start_time": START.isoformat(),
                "end_time": END.isoformat(),
            },
        )
        self.assertEqual(response.status_code, 200)
        body = response.json()
        self.assertEqual(body["peak_hour"]["hour"], 18)
        self.assertEqual(len(body["buckets"]), 24)

    def test_invalid_range_maps_to_422(self) -> None:
        response = self.client.get(
            "/api/analytics/peak-hours",
            params={
                "start_time": END.isoformat(),
                "end_time": START.isoformat(),
            },
        )
        self.assertEqual(response.status_code, 422)

    def test_requires_authentication(self) -> None:
        app.dependency_overrides.pop(get_current_user)
        response = self.client.get(
            "/api/analytics/peak-hours",
            params={
                "start_time": START.isoformat(),
                "end_time": END.isoformat(),
            },
        )
        self.assertEqual(response.status_code, 401)


if __name__ == "__main__":
    unittest.main()
