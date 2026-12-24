import unittest

from fastapi.testclient import TestClient

from app.main import app
from app.metrics import metrics


class MetricsEndpointTest(unittest.TestCase):
    def setUp(self) -> None:
        self.client = TestClient(app)

    def test_exposes_prometheus_text_and_records_requests(self) -> None:
        response = self.client.get("/metrics")
        self.assertEqual(response.status_code, 200)
        self.assertIn("sarv_analytics_requests_total", response.text)

        self.client.get("/does-not-exist")
        second = self.client.get("/metrics")
        self.assertIn('path="unmatched"', second.text)
        self.assertIn('status="404"', second.text)

    def test_renders_cache_counters(self) -> None:
        metrics.record_cache("HIT")
        response = self.client.get("/metrics")
        self.assertIn(
            'sarv_analytics_cache_events_total{result="HIT"}',
            response.text,
        )


if __name__ == "__main__":
    unittest.main()
