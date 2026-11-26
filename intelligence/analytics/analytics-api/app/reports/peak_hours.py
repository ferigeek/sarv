from datetime import datetime

from sqlalchemy import text
from sqlalchemy.orm import Session

from app.reports.common import resolve_bounds
from app.schemas.reports import PeakHour, PeakHoursResponse


def hourly_distribution(
    db: Session, start_time: datetime, end_time: datetime
) -> list[PeakHour]:
    rows = db.execute(
        text(
            """
            SELECT
                EXTRACT(HOUR FROM created_at AT TIME ZONE 'UTC')::int AS hour,
                COUNT(*) AS event_count,
                COUNT(DISTINCT user_id) AS active_users
            FROM event_logs
            WHERE created_at >= :start_time
              AND created_at < :end_time
            GROUP BY hour
            ORDER BY hour
            """
        ),
        {"start_time": start_time, "end_time": end_time},
    ).all()

    buckets = [
        PeakHour(hour=hour, event_count=0, active_users=0) for hour in range(24)
    ]
    for hour, event_count, active_users in rows:
        hour = int(hour)
        if 0 <= hour <= 23:
            buckets[hour] = PeakHour(
                hour=hour,
                event_count=int(event_count),
                active_users=int(active_users),
            )
    return buckets


def peak_hour_of(buckets: list[PeakHour]) -> PeakHour:
    return max(buckets, key=lambda bucket: (bucket.event_count, -bucket.hour))


def peak_hours_report(
    db: Session,
    start_time: datetime | None,
    end_time: datetime | None,
) -> PeakHoursResponse:
    start, end = resolve_bounds(start_time, end_time)
    buckets = hourly_distribution(db, start, end)
    return PeakHoursResponse(
        start_time=start,
        end_time=end,
        timezone="UTC",
        peak_hour=peak_hour_of(buckets),
        buckets=buckets,
    )
