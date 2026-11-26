from datetime import datetime

from sqlalchemy import text
from sqlalchemy.orm import Session

from app.reports.common import ensure_utc, resolve_range
from app.reports.peak_hours import hourly_distribution, peak_hour_of
from app.schemas.reports import ActivityBucket, ActivityResponse


def activity_report(
    db: Session,
    start_time: datetime | None,
    end_time: datetime | None,
    interval: str,
) -> ActivityResponse:
    resolved = resolve_range(start_time, end_time, interval)

    active_users = db.execute(
        text(
            """
            SELECT COUNT(DISTINCT user_id)
            FROM event_logs
            WHERE created_at >= :start_time
              AND created_at < :end_time
              AND user_id IS NOT NULL
            """
        ),
        {"start_time": resolved.start, "end_time": resolved.end},
    ).scalar_one()

    rows = db.execute(
        text(
            """
            SELECT
                date_bin(
                    CAST(:interval AS interval),
                    created_at,
                    :start_time
                ) AS period,
                COUNT(*) AS event_count,
                COUNT(DISTINCT user_id) AS active_users
            FROM event_logs
            WHERE created_at >= :start_time
              AND created_at < :end_time
            GROUP BY period
            ORDER BY period
            """
        ),
        {
            "interval": resolved.postgres_interval,
            "start_time": resolved.start,
            "end_time": resolved.end,
        },
    ).all()

    by_period = {
        ensure_utc(period): (int(active), int(events))
        for period, events, active in rows
    }
    buckets = []
    for bucket_start in resolved.buckets:
        active, events = by_period.get(ensure_utc(bucket_start), (0, 0))
        buckets.append(
            ActivityBucket(
                period_start=bucket_start,
                active_users=active,
                event_count=events,
            )
        )

    hourly = hourly_distribution(db, resolved.start, resolved.end)
    return ActivityResponse(
        start_time=resolved.start,
        end_time=resolved.end,
        interval=resolved.interval,
        active_users=int(active_users),
        busiest_hour=peak_hour_of(hourly),
        buckets=buckets,
    )
