from datetime import datetime

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.db import get_core_db
from app.dependencies import get_current_user
from app.models import DashboardUser
from app.reports.users import most_active_users_report
from app.schemas.reports import MostActiveUsersResponse

router = APIRouter()


@router.get(
    "/most-active-users",
    response_model=MostActiveUsersResponse,
    summary="Users ranked by event count",
)
def most_active_users(
    start_time: datetime | None = Query(default=None),
    end_time: datetime | None = Query(default=None),
    limit: int = Query(default=10, ge=1, le=100),
    db: Session = Depends(get_core_db),
    _current_user: DashboardUser = Depends(get_current_user),
) -> MostActiveUsersResponse:
    return most_active_users_report(db, start_time, end_time, limit)
