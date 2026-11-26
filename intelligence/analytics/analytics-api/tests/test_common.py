import unittest
from datetime import datetime, timedelta, timezone

from app.errors import ReportValidationError
from app.reports.common import (
    MAX_BUCKETS,
    parse_interval,
    resolve_bounds,
    resolve_range,
)

UTC = timezone.utc


class IntervalTest(unittest.TestCase):
    def test_parses_supported_units(self) -> None:
        cases = [
            ("15m", timedelta(minutes=15), "15 minutes"),
            ("1h", timedelta(hours=1), "1 hours"),
            ("2d", timedelta(days=2), "2 days"),
            ("1w", timedelta(weeks=1), "1 weeks"),
        ]
        for raw, step, postgres in cases:
            with self.subTest(raw=raw):
                self.assertEqual(parse_interval(raw), (step, postgres))

    def test_rejects_unknown_or_zero_intervals(self) -> None:
        for raw in ("1M", "0h", "1", "h", "-1h"):
            with self.subTest(raw=raw):
                with self.assertRaises(ReportValidationError):
                    parse_interval(raw)


class RangeTest(unittest.TestCase):
    def test_defaults_to_the_last_seven_days(self) -> None:
        start, end = resolve_bounds(None, None)
        self.assertEqual(end.tzinfo, UTC)
        self.assertEqual(end - start, timedelta(days=7))

    def test_naive_timestamps_are_treated_as_utc(self) -> None:
        start = datetime(2026, 1, 1)
        end = datetime(2026, 1, 2)
        resolved_start, resolved_end = resolve_bounds(start, end)
        self.assertEqual(resolved_start.tzinfo, UTC)
        self.assertEqual(resolved_end.tzinfo, UTC)

    def test_rejects_equal_or_reversed_bounds(self) -> None:
        moment = datetime(2026, 1, 1, tzinfo=UTC)
        with self.assertRaises(ReportValidationError):
            resolve_bounds(moment, moment)
        with self.assertRaises(ReportValidationError):
            resolve_bounds(moment + timedelta(hours=1), moment)

    def test_resolves_buckets_aligned_to_start(self) -> None:
        start = datetime(2026, 1, 1, 0, 30, tzinfo=UTC)
        resolved = resolve_range(start, start + timedelta(hours=2), "1h")
        self.assertEqual(
            resolved.buckets,
            [start, start + timedelta(hours=1)],
        )

    def test_rejects_more_than_max_buckets(self) -> None:
        start = datetime(2026, 1, 1, tzinfo=UTC)
        end = start + timedelta(hours=MAX_BUCKETS + 1)
        with self.assertRaises(ReportValidationError):
            resolve_range(start, end, "1h")


if __name__ == "__main__":
    unittest.main()
