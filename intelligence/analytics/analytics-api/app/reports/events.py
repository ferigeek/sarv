from datetime import datetime

from sqlalchemy import text
from sqlalchemy.orm import Session

from app.reports.common import ensure_utc, resolve_range
from app.schemas.reports import EventBucket, EventsResponse, EventTypeCount

KNOWN_EVENT_TYPES = (
    "VIEW_POST",
    "LIKE_POST",
    "DISLIKE_POST",
    "CREATE_COMMENT",
    "REPOST_POST",
    "FOLLOW_USER",
    "UNFOLLOW_USER",
    "VIEW_PROFILE",
    "CREATE_POST",
    "REQUEST_FEED",
    "LOGIN",
    "REGISTER",
    "QUOTE_POST",
)

TOP_TYPES = 6
OTHER_TYPE = "OTHER"


def _ranked_types(counts: dict[str, int]) -> list[EventTypeCount]:
    return sorted(
        (EventTypeCount(event_type=name, count=count) for name, count in counts.items()),
        key=lambda item: (-item.count, item.event_type),
    )


def _top_types(ranked: list[EventTypeCount]) -> list[EventTypeCount]:
    with_events = [item for item in ranked if item.count > 0]
    head = with_events[:TOP_TYPES]
    tail = with_events[TOP_TYPES:]
    if tail:
        head.append(
            EventTypeCount(
                event_type=OTHER_TYPE,
                count=sum(item.count for item in tail),
            )
        )
    return head


def events_report(
    db: Session,
    start_time: datetime | None,
    end_time: datetime | None,
    interval: str,
) -> EventsResponse:
    resolved = resolve_range(start_time, end_time, interval)

    rows = db.execute(
        text(
            """
            SELECT type::text AS event_type, COUNT(*) AS count
            FROM event_logs
            WHERE created_at >= :start_time
              AND created_at < :end_time
            GROUP BY type
            """
        ),
        {"start_time": resolved.start, "end_time": resolved.end},
    ).all()

    counts = {event_type: 0 for event_type in KNOWN_EVENT_TYPES}
    for event_type, count in rows:
        counts[event_type] = counts.get(event_type, 0) + int(count)

    ranked = _ranked_types(counts)
    total_events = sum(counts.values())

    bucket_rows = db.execute(
        text(
            """
            SELECT
                date_bin(
                    CAST(:interval AS interval),
                    created_at,
                    :start_time
                ) AS period,
                type::text AS event_type,
                COUNT(*) AS count
            FROM event_logs
            WHERE created_at >= :start_time
              AND created_at < :end_time
            GROUP BY period, event_type
            ORDER BY period, event_type
            """
        ),
        {
            "interval": resolved.postgres_interval,
            "start_time": resolved.start,
            "end_time": resolved.end,
        },
    ).all()

    bucket_counts: dict[datetime, dict[str, int]] = {
        ensure_utc(bucket): {event_type: 0 for event_type in counts}
        for bucket in resolved.buckets
    }
    for period, event_type, count in bucket_rows:
        period = ensure_utc(period)
        if period in bucket_counts and event_type in bucket_counts[period]:
            bucket_counts[period][event_type] = int(count)

    buckets = [
        EventBucket(
            period_start=bucket,
            counts=bucket_counts[ensure_utc(bucket)],
        )
        for bucket in resolved.buckets
    ]

    return EventsResponse(
        start_time=resolved.start,
        end_time=resolved.end,
        interval=resolved.interval,
        total_events=total_events,
        by_type=ranked,
        top_types=_top_types(ranked),
        buckets=buckets,
    )
