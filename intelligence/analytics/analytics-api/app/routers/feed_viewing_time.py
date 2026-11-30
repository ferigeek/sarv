from datetime import datetime

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.db import get_core_db
from app.dependencies import get_current_user
from app.models import DashboardUser
from app.reports.feed_viewing_time import feed_viewing_time_report
from app.schemas.reports import FeedViewingTimeResponse

router = APIRouter()


@router.get(
    "/feed-viewing-time",
    response_model=FeedViewingTimeResponse,
    summary="Average visible time per feed session",
)
def feed_viewing_time(
    start_time: datetime | None = Query(default=None),
    end_time: datetime | None = Query(default=None),
    interval: str = Query(default="1h"),
    db: Session = Depends(get_core_db),
    _current_user: DashboardUser = Depends(get_current_user),
) -> FeedViewingTimeResponse:
    return feed_viewing_time_report(db, start_time, end_time, interval)
