from collections import defaultdict
from threading import Lock


class AnalyticsMetrics:
    def __init__(self) -> None:
        self._lock = Lock()
        self._requests: dict[tuple[str, str, int], int] = defaultdict(int)
        self._duration_sums: dict[tuple[str, str], float] = defaultdict(float)
        self._duration_counts: dict[tuple[str, str], int] = defaultdict(int)
        self._cache_events: dict[str, int] = defaultdict(int)

    def record_request(
        self, method: str, path: str, status: int, duration_seconds: float
    ) -> None:
        with self._lock:
            self._requests[(method, path, status)] += 1
            self._duration_sums[(method, path)] += duration_seconds
            self._duration_counts[(method, path)] += 1

    def record_cache(self, result: str) -> None:
        with self._lock:
            self._cache_events[result] += 1

    def render(self) -> str:
        lines = [
            "# HELP sarv_analytics_requests_total HTTP requests by method, "
            "route, and status.",
            "# TYPE sarv_analytics_requests_total counter",
        ]
        with self._lock:
            for (method, path, status), count in sorted(self._requests.items()):
                lines.append(
                    "sarv_analytics_requests_total"
                    f'{{method="{method}",path="{path}",status="{status}"}} '
                    f"{count}"
                )

            lines.extend(
                [
                    "# HELP sarv_analytics_request_duration_seconds "
                    "HTTP request duration.",
                    "# TYPE sarv_analytics_request_duration_seconds summary",
                ]
            )
            for (method, path), total in sorted(self._duration_sums.items()):
                labels = f'method="{method}",path="{path}"'
                lines.append(
                    "sarv_analytics_request_duration_seconds_sum"
                    f"{{{labels}}} {total:.6f}"
                )
                lines.append(
                    "sarv_analytics_request_duration_seconds_count"
                    f"{{{labels}}} {self._duration_counts[(method, path)]}"
                )

            lines.extend(
                [
                    "# HELP sarv_analytics_cache_events_total Topic cache outcomes.",
                    "# TYPE sarv_analytics_cache_events_total counter",
                ]
            )
            for result, count in sorted(self._cache_events.items()):
                lines.append(
                    "sarv_analytics_cache_events_total"
                    f'{{result="{result}"}} {count}'
                )
        return "\n".join(lines) + "\n"


metrics = AnalyticsMetrics()
