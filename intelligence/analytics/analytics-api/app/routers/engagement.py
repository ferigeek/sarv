from datetime import datetime

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.db import get_core_db
from app.dependencies import get_current_user
from app.models import DashboardUser
from app.reports.engagement import engagement_report
from app.schemas.reports import EngagementResponse

router = APIRouter()


@router.get(
    "/engagement",
    response_model=EngagementResponse,
    summary="Active, new, and returning users over time",
)
def engagement(
    start_time: datetime | None = Query(default=None),
    end_time: datetime | None = Query(default=None),
    interval: str = Query(default="1h"),
    db: Session = Depends(get_core_db),
    _current_user: DashboardUser = Depends(get_current_user),
) -> EngagementResponse:
    return engagement_report(db, start_time, end_time, interval)
