from datetime import datetime

from sqlalchemy import text
from sqlalchemy.orm import Session

from app.reports.common import ensure_utc, resolve_range
from app.schemas.reports import (
    FeedViewingBucket,
    FeedViewingStats,
    FeedViewingTimeResponse,
)

MIN_DURATION_MS = 1
MAX_DURATION_MS = 1_800_000

_DURATION_SQL = "(metadata->>'duration_ms')::bigint"

_WHERE = f"""
    type = 'FEED_DWELL'
    AND metadata ? 'duration_ms'
    AND (metadata->>'duration_ms') ~ '^[0-9]+$'
    AND length(metadata->>'duration_ms') <= 7
    AND {_DURATION_SQL} BETWEEN :min_duration AND :max_duration
    AND created_at >= :start_time
    AND created_at < :end_time
"""


def feed_viewing_time_report(
    db: Session,
    start_time: datetime | None,
    end_time: datetime | None,
    interval: str,
) -> FeedViewingTimeResponse:
    resolved = resolve_range(start_time, end_time, interval)
    params = {
        "start_time": resolved.start,
        "end_time": resolved.end,
        "min_duration": MIN_DURATION_MS,
        "max_duration": MAX_DURATION_MS,
    }

    overall_row = db.execute(
        text(
            f"""
            SELECT COUNT(*), COALESCE(SUM({_DURATION_SQL}), 0)
            FROM event_logs
            WHERE {_WHERE}
            """
        ),
        params,
    ).one()

    total_ms, samples = int(overall_row[1]), int(overall_row[0])
    overall = FeedViewingStats(
        average_duration_ms=(total_ms / samples) if samples else None,
        samples=samples,
    )

    bucket_rows = db.execute(
        text(
            f"""
            SELECT
                date_bin(
                    CAST(:interval AS interval),
                    created_at,
                    :start_time
                ) AS period,
                COUNT(*) AS samples,
                COALESCE(SUM({_DURATION_SQL}), 0) AS total_ms
            FROM event_logs
            WHERE {_WHERE}
            GROUP BY period
            ORDER BY period
            """
        ),
        {**params, "interval": resolved.postgres_interval},
    ).all()

    values = {
        ensure_utc(period): (int(total_ms), int(samples))
        for period, samples, total_ms in bucket_rows
    }
    buckets = []
    for bucket in resolved.buckets:
        bucket_total, bucket_samples = values.get(ensure_utc(bucket), (0, 0))
        buckets.append(
            FeedViewingBucket(
                period_start=bucket,
                average_duration_ms=(
                    bucket_total / bucket_samples if bucket_samples else None
                ),
                samples=bucket_samples,
            )
        )

    return FeedViewingTimeResponse(
        start_time=resolved.start,
        end_time=resolved.end,
        interval=resolved.interval,
        overall=overall,
        buckets=buckets,
    )
