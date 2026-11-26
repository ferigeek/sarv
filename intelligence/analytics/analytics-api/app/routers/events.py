from datetime import datetime

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.db import get_core_db
from app.dependencies import get_current_user
from app.models import DashboardUser
from app.reports.events import events_report
from app.schemas.reports import EventsResponse

router = APIRouter()


@router.get(
    "/events",
    response_model=EventsResponse,
    summary="Event totals, type breakdown, trend, and top types",
)
def events(
    start_time: datetime | None = Query(default=None),
    end_time: datetime | None = Query(default=None),
    interval: str = Query(default="1h"),
    db: Session = Depends(get_core_db),
    _current_user: DashboardUser = Depends(get_current_user),
) -> EventsResponse:
    return events_report(db, start_time, end_time, interval)
