from datetime import datetime

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.db import get_core_db
from app.dependencies import get_current_user
from app.models import DashboardUser
from app.reports.viewing_time import viewing_time_report
from app.schemas.reports import ViewingTimeResponse

router = APIRouter()


@router.get(
    "/viewing-time",
    response_model=ViewingTimeResponse,
    summary="Average post viewing duration overall, by source, and over time",
)
def viewing_time(
    start_time: datetime | None = Query(default=None),
    end_time: datetime | None = Query(default=None),
    interval: str = Query(default="1h"),
    source: str | None = Query(default=None),
    db: Session = Depends(get_core_db),
    _current_user: DashboardUser = Depends(get_current_user),
) -> ViewingTimeResponse:
    return viewing_time_report(db, start_time, end_time, interval, source)
