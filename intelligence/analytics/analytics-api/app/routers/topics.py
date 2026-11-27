from datetime import datetime

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.db import get_core_db
from app.dependencies import get_current_user
from app.models import DashboardUser
from app.reports.topics import topics_report
from app.schemas.reports import TopicsResponse

router = APIRouter()


@router.get(
    "/topics",
    response_model=TopicsResponse,
    summary="Most important post terms ranked by TF-IDF",
)
def topics(
    start_time: datetime | None = Query(default=None),
    end_time: datetime | None = Query(default=None),
    limit: int = Query(default=20, ge=1, le=50),
    db: Session = Depends(get_core_db),
    _current_user: DashboardUser = Depends(get_current_user),
) -> TopicsResponse:
    return topics_report(db, start_time, end_time, limit)
