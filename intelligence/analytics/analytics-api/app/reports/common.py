import re
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone

from app.errors import ReportValidationError

MAX_BUCKETS = 1000
DEFAULT_RANGE = timedelta(days=7)

_INTERVAL_PATTERN = re.compile(r"^(\d+)([mhdw])$")

_PG_UNITS = {
    "m": "minutes",
    "h": "hours",
    "d": "days",
    "w": "weeks",
}

_PY_UNITS = {
    "m": "minutes",
    "h": "hours",
    "d": "days",
    "w": "weeks",
}


@dataclass(frozen=True)
class ResolvedRange:
    start: datetime
    end: datetime
    interval: str
    postgres_interval: str
    step: timedelta
    buckets: list[datetime]


def ensure_utc(value: datetime) -> datetime:
    if value.tzinfo is None:
        return value.replace(tzinfo=timezone.utc)
    return value.astimezone(timezone.utc)


def parse_interval(raw: str) -> tuple[timedelta, str]:
    match = _INTERVAL_PATTERN.fullmatch(raw.strip())
    if match is None:
        raise ReportValidationError(
            f"Invalid interval {raw!r}: expected a duration like '15m', "
            "'1h', '1d', or '1w'"
        )
    amount, unit = int(match.group(1)), match.group(2)
    if amount < 1:
        raise ReportValidationError(f"Invalid interval {raw!r}: amount must be >= 1")
    try:
        step = timedelta(**{_PY_UNITS[unit]: amount})
    except OverflowError as exc:
        raise ReportValidationError(f"Invalid interval {raw!r}: too large") from exc
    return step, f"{amount} {_PG_UNITS[unit]}"


def resolve_bounds(
    start_time: datetime | None, end_time: datetime | None
) -> tuple[datetime, datetime]:
    end = ensure_utc(end_time) if end_time is not None else datetime.now(timezone.utc)
    start = (
        ensure_utc(start_time)
        if start_time is not None
        else end - DEFAULT_RANGE
    )
    if start >= end:
        raise ReportValidationError("start_time must be before end_time")
    return start, end


def build_bucket_starts(
    start: datetime, end: datetime, step: timedelta
) -> list[datetime]:
    buckets: list[datetime] = []
    current = start
    while current < end:
        buckets.append(current)
        current += step
    return buckets


def resolve_range(
    start_time: datetime | None,
    end_time: datetime | None,
    interval: str,
) -> ResolvedRange:
    start, end = resolve_bounds(start_time, end_time)
    step, postgres_interval = parse_interval(interval)
    buckets = build_bucket_starts(start, end, step)
    if len(buckets) > MAX_BUCKETS:
        raise ReportValidationError(
            f"Too many buckets ({len(buckets)}): choose a larger interval or "
            f"a shorter range (max {MAX_BUCKETS})"
        )
    return ResolvedRange(
        start=start,
        end=end,
        interval=interval.strip(),
        postgres_interval=postgres_interval,
        step=step,
        buckets=buckets,
    )
