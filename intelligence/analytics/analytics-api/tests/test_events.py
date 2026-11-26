import unittest
from datetime import datetime, timedelta, timezone

from fastapi.testclient import TestClient

from app.db import get_core_db
from app.dependencies import get_current_user
from app.errors import ReportValidationError
from app.main import app
from app.reports.events import KNOWN_EVENT_TYPES, events_report
from fakes import FakeSession, current_user

UTC = timezone.utc
START = datetime(2026, 1, 1, tzinfo=UTC)
END = START + timedelta(hours=2)


class EventsReportTest(unittest.TestCase):
    def test_totals_top_six_and_zero_filled_buckets(self) -> None:
        totals = [
            ("VIEW_POST", 80),
            ("LIKE_POST", 70),
            ("DISLIKE_POST", 60),
            ("CREATE_COMMENT", 50),
            ("REPOST_POST", 40),
            ("FOLLOW_USER", 30),
            ("UNFOLLOW_USER", 20),
            ("CUSTOM_EVENT", 10),
        ]
        buckets = [
            (START, "VIEW_POST", 40),
            (START + timedelta(hours=1), "LIKE_POST", 5),
        ]
        db = FakeSession(totals, buckets)

        result = events_report(db, START, END, "1h")

        self.assertEqual(result.total_events, 360)
        self.assertEqual(result.by_type[0].event_type, "VIEW_POST")
        self.assertEqual(result.by_type[0].count, 80)
        self.assertIn("REGISTER", {item.event_type for item in result.by_type})
        self.assertIn("CUSTOM_EVENT", {item.event_type for item in result.by_type})

        self.assertEqual(len(result.top_types), 7)
        self.assertEqual(result.top_types[-1].event_type, "OTHER")
        self.assertEqual(result.top_types[-1].count, 30)

        self.assertEqual(len(result.buckets), 2)
        self.assertEqual(result.buckets[0].counts["VIEW_POST"], 40)
        self.assertEqual(result.buckets[0].counts["LIKE_POST"], 0)
        self.assertEqual(result.buckets[1].counts["VIEW_POST"], 0)
        self.assertEqual(result.buckets[1].counts["LIKE_POST"], 5)
        self.assertEqual(result.buckets[1].counts["REGISTER"], 0)

    def test_empty_range_has_known_types_and_no_top_types(self) -> None:
        db = FakeSession([], [])
        result = events_report(db, START, END, "1h")
        self.assertEqual(result.total_events, 0)
        self.assertEqual(len(result.by_type), len(KNOWN_EVENT_TYPES))
        self.assertTrue(all(item.count == 0 for item in result.by_type))
        self.assertEqual(result.top_types, [])

    def test_rejects_invalid_interval(self) -> None:
        with self.assertRaises(ReportValidationError):
            events_report(FakeSession(), START, END, "1M")


class EventsEndpointTest(unittest.TestCase):
    def setUp(self) -> None:
        self.db = FakeSession(
            [("VIEW_POST", 10)],
            [(START, "VIEW_POST", 10)],
        )
        app.dependency_overrides[get_core_db] = lambda: self.db
        app.dependency_overrides[get_current_user] = current_user
        self.client = TestClient(app)

    def tearDown(self) -> None:
        app.dependency_overrides.clear()

    def test_returns_report(self) -> None:
        response = self.client.get(
            "/api/analytics/events",
            params={
                "start_time": START.isoformat(),
                "end_time": END.isoformat(),
                "interval": "1h",
            },
        )
        self.assertEqual(response.status_code, 200)
        body = response.json()
        self.assertEqual(body["total_events"], 10)
        self.assertEqual(len(body["buckets"]), 2)
        self.assertEqual(body["top_types"][0]["event_type"], "VIEW_POST")

    def test_requires_authentication(self) -> None:
        app.dependency_overrides.pop(get_current_user)
        response = self.client.get(
            "/api/analytics/events",
            params={
                "start_time": START.isoformat(),
                "end_time": END.isoformat(),
            },
        )
        self.assertEqual(response.status_code, 401)


if __name__ == "__main__":
    unittest.main()
