from datetime import datetime

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.db import get_core_db
from app.dependencies import get_current_user
from app.models import DashboardUser
from app.reports.trending_posts import trending_posts_report
from app.schemas.reports import TrendingPostsResponse

router = APIRouter()


@router.get(
    "/trending-posts",
    response_model=TrendingPostsResponse,
    summary="Posts ranked by likes, comments, and views",
)
def trending_posts(
    start_time: datetime | None = Query(default=None),
    end_time: datetime | None = Query(default=None),
    limit: int = Query(default=10, ge=1, le=50),
    db: Session = Depends(get_core_db),
    _current_user: DashboardUser = Depends(get_current_user),
) -> TrendingPostsResponse:
    return trending_posts_report(db, start_time, end_time, limit)
