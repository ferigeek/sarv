from datetime import datetime

from sqlalchemy import text
from sqlalchemy.orm import Session

from app.reports.common import ensure_utc, resolve_range
from app.schemas.reports import (
    EngagementBucket,
    EngagementResponse,
    EngagementTotals,
)


def engagement_report(
    db: Session,
    start_time: datetime | None,
    end_time: datetime | None,
    interval: str,
) -> EngagementResponse:
    resolved = resolve_range(start_time, end_time, interval)
    params = {"start_time": resolved.start, "end_time": resolved.end}

    totals_row = db.execute(
        text(
            """
            SELECT
                (
                    SELECT COUNT(DISTINCT user_id)
                    FROM event_logs
                    WHERE created_at >= :start_time
                      AND created_at < :end_time
                      AND user_id IS NOT NULL
                ) AS active_users,
                (
                    SELECT COUNT(*)
                    FROM users
                    WHERE created_at >= :start_time
                      AND created_at < :end_time
                      AND status = 'ACTIVE'
                ) AS new_users,
                (
                    SELECT COUNT(DISTINCT e.user_id)
                    FROM event_logs e
                    JOIN users u ON u.id = e.user_id
                    WHERE e.created_at >= :start_time
                      AND e.created_at < :end_time
                      AND u.created_at < :start_time
                      AND u.status = 'ACTIVE'
                ) AS returning_users
            """
        ),
        params,
    ).one()
    totals = EngagementTotals(
        active_users=int(totals_row[0]),
        new_users=int(totals_row[1]),
        returning_users=int(totals_row[2]),
    )

    bucket_params = {
        "interval": resolved.postgres_interval,
        **params,
    }

    active_rows = db.execute(
        text(
            """
            SELECT
                date_bin(
                    CAST(:interval AS interval),
                    created_at,
                    :start_time
                ) AS period,
                COUNT(DISTINCT user_id) AS active_users
            FROM event_logs
            WHERE created_at >= :start_time
              AND created_at < :end_time
              AND user_id IS NOT NULL
            GROUP BY period
            ORDER BY period
            """
        ),
        bucket_params,
    ).all()

    new_rows = db.execute(
        text(
            """
            SELECT
                date_bin(
                    CAST(:interval AS interval),
                    created_at,
                    :start_time
                ) AS period,
                COUNT(*) AS new_users
            FROM users
            WHERE created_at >= :start_time
              AND created_at < :end_time
              AND status = 'ACTIVE'
            GROUP BY period
            ORDER BY period
            """
        ),
        bucket_params,
    ).all()

    returning_rows = db.execute(
        text(
            """
            SELECT
                date_bin(
                    CAST(:interval AS interval),
                    e.created_at,
                    :start_time
                ) AS period,
                COUNT(DISTINCT e.user_id) AS returning_users
            FROM event_logs e
            JOIN users u ON u.id = e.user_id
            WHERE e.created_at >= :start_time
              AND e.created_at < :end_time
              AND u.created_at < date_bin(
                    CAST(:interval AS interval),
                    e.created_at,
                    :start_time
                )
              AND u.status = 'ACTIVE'
            GROUP BY period
            ORDER BY period
            """
        ),
        bucket_params,
    ).all()

    active_by_period = {
        ensure_utc(period): int(count) for period, count in active_rows
    }
    new_by_period = {
        ensure_utc(period): int(count) for period, count in new_rows
    }
    returning_by_period = {
        ensure_utc(period): int(count) for period, count in returning_rows
    }

    buckets = [
        EngagementBucket(
            period_start=bucket,
            active_users=active_by_period.get(ensure_utc(bucket), 0),
            new_users=new_by_period.get(ensure_utc(bucket), 0),
            returning_users=returning_by_period.get(ensure_utc(bucket), 0),
        )
        for bucket in resolved.buckets
    ]

    return EngagementResponse(
        start_time=resolved.start,
        end_time=resolved.end,
        interval=resolved.interval,
        totals=totals,
        buckets=buckets,
    )
