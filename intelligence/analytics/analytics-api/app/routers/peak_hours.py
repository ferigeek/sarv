from datetime import datetime

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.db import get_core_db
from app.dependencies import get_current_user
from app.models import DashboardUser
from app.reports.peak_hours import peak_hours_report
from app.schemas.reports import PeakHoursResponse

router = APIRouter()


@router.get(
    "/peak-hours",
    response_model=PeakHoursResponse,
    summary="Event and active-user distribution by UTC hour of day",
)
def peak_hours(
    start_time: datetime | None = Query(default=None),
    end_time: datetime | None = Query(default=None),
    db: Session = Depends(get_core_db),
    _current_user: DashboardUser = Depends(get_current_user),
) -> PeakHoursResponse:
    return peak_hours_report(db, start_time, end_time)
