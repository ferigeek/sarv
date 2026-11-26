import unittest
from datetime import datetime, timedelta, timezone

from fastapi.testclient import TestClient

from app.db import get_core_db
from app.dependencies import get_current_user
from app.errors import ReportValidationError
from app.main import app
from app.reports.users import most_active_users_report
from fakes import FakeSession, current_user

UTC = timezone.utc
START = datetime(2026, 1, 1, tzinfo=UTC)
END = START + timedelta(days=1)


class MostActiveUsersReportTest(unittest.TestCase):
    def test_returns_ranked_users(self) -> None:
        db = FakeSession(
            [
                (7, "feri", "Feri", 900),
                (3, "ali", "Ali", 800),
            ]
        )
        result = most_active_users_report(db, START, END, 10)
        self.assertEqual(result.limit, 10)
        self.assertEqual(len(result.users), 2)
        self.assertEqual(result.users[0].user_id, 7)
        self.assertEqual(result.users[0].username, "feri")
        self.assertEqual(result.users[0].display_name, "Feri")
        self.assertEqual(result.users[0].event_count, 900)

    def test_rejects_limit_out_of_range(self) -> None:
        with self.assertRaises(ReportValidationError):
            most_active_users_report(FakeSession(), START, END, 0)
        with self.assertRaises(ReportValidationError):
            most_active_users_report(FakeSession(), START, END, 101)


class MostActiveUsersEndpointTest(unittest.TestCase):
    def setUp(self) -> None:
        self.db = FakeSession([(7, "feri", "Feri", 900)])
        app.dependency_overrides[get_core_db] = lambda: self.db
        app.dependency_overrides[get_current_user] = current_user
        self.client = TestClient(app)

    def tearDown(self) -> None:
        app.dependency_overrides.clear()

    def test_returns_leaderboard(self) -> None:
        response = self.client.get(
            "/api/analytics/most-active-users",
            params={
                "start_time": START.isoformat(),
                "end_time": END.isoformat(),
                "limit": 100,
            },
        )
        self.assertEqual(response.status_code, 200)
        body = response.json()
        self.assertEqual(body["limit"], 100)
        self.assertEqual(body["users"][0]["username"], "feri")

    def test_limit_above_max_maps_to_422(self) -> None:
        response = self.client.get(
            "/api/analytics/most-active-users",
            params={
                "start_time": START.isoformat(),
                "end_time": END.isoformat(),
                "limit": 101,
            },
        )
        self.assertEqual(response.status_code, 422)

    def test_requires_authentication(self) -> None:
        app.dependency_overrides.pop(get_current_user)
        response = self.client.get(
            "/api/analytics/most-active-users",
            params={
                "start_time": START.isoformat(),
                "end_time": END.isoformat(),
            },
        )
        self.assertEqual(response.status_code, 401)


if __name__ == "__main__":
    unittest.main()
