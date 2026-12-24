from datetime import datetime

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.db import get_core_db
from app.dependencies import get_current_user
from app.models import DashboardUser
from app.reports.activity import activity_report
from app.schemas.reports import ActivityResponse

router = APIRouter()


@router.get(
    "/activity",
    response_model=ActivityResponse,
    summary="Active users over time, current active users, and busiest hour",
)
def activity(
    start_time: datetime | None = Query(default=None),
    end_time: datetime | None = Query(default=None),
    interval: str = Query(default="1h"),
    db: Session = Depends(get_core_db),
    _current_user: DashboardUser = Depends(get_current_user),
) -> ActivityResponse:
    return activity_report(db, start_time, end_time, interval)
