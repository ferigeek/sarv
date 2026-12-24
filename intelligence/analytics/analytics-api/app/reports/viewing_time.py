from datetime import datetime

from sqlalchemy import text
from sqlalchemy.orm import Session

from app.errors import ReportValidationError
from app.reports.common import ensure_utc, resolve_range
from app.schemas.reports import ViewingBucket, ViewingStats, ViewingTimeResponse

KNOWN_SOURCES = ("FEED", "DETAIL")
UNKNOWN_SOURCE = "UNKNOWN"
ALL_SOURCES = (*KNOWN_SOURCES, UNKNOWN_SOURCE)

MIN_DURATION_MS = 1
MAX_DURATION_MS = 1_800_000

_DURATION_SQL = "(metadata->>'duration_ms')::bigint"
_SOURCE_SQL = (
    "CASE "
    "WHEN metadata->>'source' IN ('FEED', 'DETAIL') "
    "THEN metadata->>'source' "
    f"ELSE '{UNKNOWN_SOURCE}' END"
)


def _validate_source(source: str | None) -> None:
    if source is not None and source not in KNOWN_SOURCES:
        raise ReportValidationError(
            f"Invalid source {source!r}: expected 'FEED' or 'DETAIL'"
        )


def _stats(total_ms: int, samples: int) -> ViewingStats:
    return ViewingStats(
        average_duration_ms=(total_ms / samples) if samples else None,
        samples=samples,
    )


def _predicate(source: str | None) -> str:
    clause = f"""
        type = 'VIEW_POST'
        AND metadata ? 'duration_ms'
        AND (metadata->>'duration_ms') ~ '^[0-9]+$'
        AND length(metadata->>'duration_ms') <= 7
        AND {_DURATION_SQL} BETWEEN :min_duration AND :max_duration
        AND created_at >= :start_time
        AND created_at < :end_time
    """
    if source is not None:
        clause += " AND metadata->>'source' = :source"
    return clause


def _params(resolved, source: str | None) -> dict:
    params = {
        "start_time": resolved.start,
        "end_time": resolved.end,
        "min_duration": MIN_DURATION_MS,
        "max_duration": MAX_DURATION_MS,
    }
    if source is not None:
        params["source"] = source
    return params


def viewing_time_report(
    db: Session,
    start_time: datetime | None,
    end_time: datetime | None,
    interval: str,
    source: str | None,
) -> ViewingTimeResponse:
    resolved = resolve_range(start_time, end_time, interval)
    _validate_source(source)

    where = _predicate(source)
    params = _params(resolved, source)

    overall_row = db.execute(
        text(
            f"""
            SELECT COUNT(*), COALESCE(SUM({_DURATION_SQL}), 0)
            FROM event_logs
            WHERE {where}
            """
        ),
        params,
    ).one()
    overall = _stats(int(overall_row[1]), int(overall_row[0]))

    source_rows = db.execute(
        text(
            f"""
            SELECT
                {_SOURCE_SQL} AS source,
                COUNT(*) AS samples,
                COALESCE(SUM({_DURATION_SQL}), 0) AS total_ms
            FROM event_logs
            WHERE {where}
            GROUP BY 1
            ORDER BY 1
            """
        ),
        params,
    ).all()

    by_source = {
        source_name: ViewingStats(average_duration_ms=None, samples=0)
        for source_name in ALL_SOURCES
    }
    for source_name, samples, total_ms in source_rows:
        if source_name in by_source:
            by_source[source_name] = _stats(int(total_ms), int(samples))

    bucket_params = {
        **params,
        "interval": resolved.postgres_interval,
    }
    bucket_rows = db.execute(
        text(
            f"""
            SELECT
                date_bin(
                    CAST(:interval AS interval),
                    created_at,
                    :start_time
                ) AS period,
                {_SOURCE_SQL} AS source,
                COUNT(*) AS samples,
                COALESCE(SUM({_DURATION_SQL}), 0) AS total_ms
            FROM event_logs
            WHERE {where}
            GROUP BY period, source
            ORDER BY period, source
            """
        ),
        bucket_params,
    ).all()

    grid = {
        ensure_utc(bucket): {name: [0, 0] for name in ALL_SOURCES}
        for bucket in resolved.buckets
    }
    for period, source_name, samples, total_ms in bucket_rows:
        period = ensure_utc(period)
        if period in grid and source_name in grid[period]:
            grid[period][source_name] = [int(total_ms), int(samples)]

    buckets = []
    for bucket in resolved.buckets:
        split = {
            source_name: _stats(total_ms, samples)
            for source_name, (total_ms, samples) in grid[
                ensure_utc(bucket)
            ].items()
        }
        total_ms = sum(values[0] for values in grid[ensure_utc(bucket)].values())
        samples = sum(values[1] for values in grid[ensure_utc(bucket)].values())
        buckets.append(
            ViewingBucket(
                period_start=bucket,
                average_duration_ms=(total_ms / samples) if samples else None,
                samples=samples,
                by_source=split,
            )
        )

    return ViewingTimeResponse(
        start_time=resolved.start,
        end_time=resolved.end,
        interval=resolved.interval,
        overall=overall,
        by_source=by_source,
        buckets=buckets,
    )
