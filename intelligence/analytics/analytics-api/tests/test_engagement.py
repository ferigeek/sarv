import unittest
from datetime import datetime, timedelta, timezone

from fastapi.testclient import TestClient

from app.db import get_core_db
from app.dependencies import get_current_user
from app.main import app
from app.reports.engagement import engagement_report
from fakes import FakeSession, current_user

UTC = timezone.utc
START = datetime(2026, 1, 1, tzinfo=UTC)
END = START + timedelta(hours=2)


class EngagementReportTest(unittest.TestCase):
    def test_builds_totals_and_zero_filled_buckets(self) -> None:
        db = FakeSession(
            (10, 3, 7),
            [(START, 6)],
            [(START + timedelta(hours=1), 2)],
            [(START, 4)],
        )

        result = engagement_report(db, START, END, "1h")

        self.assertEqual(result.totals.active_users, 10)
        self.assertEqual(result.totals.new_users, 3)
        self.assertEqual(result.totals.returning_users, 7)
        self.assertEqual(len(result.buckets), 2)
        self.assertEqual(result.buckets[0].active_users, 6)
        self.assertEqual(result.buckets[0].new_users, 0)
        self.assertEqual(result.buckets[0].returning_users, 4)
        self.assertEqual(result.buckets[1].active_users, 0)
        self.assertEqual(result.buckets[1].new_users, 2)
        self.assertEqual(result.buckets[1].returning_users, 0)


class EngagementEndpointTest(unittest.TestCase):
    def setUp(self) -> None:
        self.db = FakeSession(
            (10, 3, 7),
            [(START, 6)],
            [],
            [],
        )
        app.dependency_overrides[get_core_db] = lambda: self.db
        app.dependency_overrides[get_current_user] = current_user
        self.client = TestClient(app)

    def tearDown(self) -> None:
        app.dependency_overrides.clear()

    def test_returns_report(self) -> None:
        response = self.client.get(
            "/api/analytics/engagement",
            params={
                "start_time": START.isoformat(),
                "end_time": END.isoformat(),
                "interval": "1h",
            },
        )
        self.assertEqual(response.status_code, 200)
        body = response.json()
        self.assertEqual(body["totals"]["new_users"], 3)
        self.assertEqual(len(body["buckets"]), 2)

    def test_requires_authentication(self) -> None:
        app.dependency_overrides.pop(get_current_user)
        response = self.client.get(
            "/api/analytics/engagement",
            params={
                "start_time": START.isoformat(),
                "end_time": END.isoformat(),
            },
        )
        self.assertEqual(response.status_code, 401)


if __name__ == "__main__":
    unittest.main()
