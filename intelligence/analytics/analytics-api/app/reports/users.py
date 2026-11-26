from datetime import datetime

from sqlalchemy import text
from sqlalchemy.orm import Session

from app.errors import ReportValidationError
from app.reports.common import resolve_bounds
from app.schemas.reports import ActiveUser, MostActiveUsersResponse

DEFAULT_LIMIT = 10
MAX_LIMIT = 100


def validate_limit(limit: int) -> None:
    if not 1 <= limit <= MAX_LIMIT:
        raise ReportValidationError(
            f"Invalid limit {limit!r}: expected 1..{MAX_LIMIT}"
        )


def most_active_users_report(
    db: Session,
    start_time: datetime | None,
    end_time: datetime | None,
    limit: int,
) -> MostActiveUsersResponse:
    start, end = resolve_bounds(start_time, end_time)
    validate_limit(limit)

    rows = db.execute(
        text(
            """
            SELECT
                u.id AS user_id,
                u.username,
                u.display_name,
                COUNT(*) AS event_count
            FROM event_logs e
            JOIN users u ON u.id = e.user_id
            WHERE e.created_at >= :start_time
              AND e.created_at < :end_time
            GROUP BY u.id, u.username, u.display_name
            ORDER BY event_count DESC, u.id ASC
            LIMIT :limit
            """
        ),
        {"start_time": start, "end_time": end, "limit": limit},
    ).all()

    users = [
        ActiveUser(
            user_id=int(user_id),
            username=username,
            display_name=display_name,
            event_count=int(event_count),
        )
        for user_id, username, display_name, event_count in rows
    ]
    return MostActiveUsersResponse(
        start_time=start,
        end_time=end,
        limit=limit,
        users=users,
    )
