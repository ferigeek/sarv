import unittest
from datetime import datetime, timedelta, timezone

from fastapi.testclient import TestClient

from app.db import get_core_db
from app.dependencies import get_current_user
from app.errors import ReportValidationError
from app.main import app
from app.reports.trending_posts import trending_posts_report
from fakes import FakeSession, current_user

UTC = timezone.utc
START = datetime(2026, 1, 1, tzinfo=UTC)
END = START + timedelta(days=1)

ROW = (
    12,
    7,
    "feri",
    "Feri",
    "A post",
    START,
    100,
    20,
    1,
    4,
    124,
)


class TrendingPostsReportTest(unittest.TestCase):
    def test_returns_ranked_posts(self) -> None:
        result = trending_posts_report(FakeSession([ROW]), START, END, 10)

        self.assertEqual(result.limit, 10)
        self.assertEqual(len(result.posts), 1)
        post = result.posts[0]
        self.assertEqual(post.post_id, 12)
        self.assertEqual(post.username, "feri")
        self.assertEqual(post.engagement_score, 124)

    def test_rejects_limit_out_of_range(self) -> None:
        with self.assertRaises(ReportValidationError):
            trending_posts_report(FakeSession(), START, END, 0)
        with self.assertRaises(ReportValidationError):
            trending_posts_report(FakeSession(), START, END, 51)


class TrendingPostsEndpointTest(unittest.TestCase):
    def setUp(self) -> None:
        self.db = FakeSession([ROW])
        app.dependency_overrides[get_core_db] = lambda: self.db
        app.dependency_overrides[get_current_user] = current_user
        self.client = TestClient(app)

    def tearDown(self) -> None:
        app.dependency_overrides.clear()

    def test_returns_report(self) -> None:
        response = self.client.get(
            "/api/analytics/trending-posts",
            params={
                "start_time": START.isoformat(),
                "end_time": END.isoformat(),
                "limit": 20,
            },
        )
        self.assertEqual(response.status_code, 200)
        body = response.json()
        self.assertEqual(body["limit"], 20)
        self.assertEqual(body["posts"][0]["post_id"], 12)

    def test_limit_above_max_maps_to_422(self) -> None:
        response = self.client.get(
            "/api/analytics/trending-posts",
            params={
                "start_time": START.isoformat(),
                "end_time": END.isoformat(),
                "limit": 51,
            },
        )
        self.assertEqual(response.status_code, 422)

    def test_requires_authentication(self) -> None:
        app.dependency_overrides.pop(get_current_user)
        response = self.client.get(
            "/api/analytics/trending-posts",
            params={
                "start_time": START.isoformat(),
                "end_time": END.isoformat(),
            },
        )
        self.assertEqual(response.status_code, 401)


if __name__ == "__main__":
    unittest.main()
