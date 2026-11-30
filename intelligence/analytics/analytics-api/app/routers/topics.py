import hashlib
import json
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, Query, Response
from pydantic import ValidationError
from sqlalchemy.orm import Session

from app.cache import CacheUnavailable, JsonCache, get_cache
from app.config import settings
from app.db import get_core_db
from app.metrics import metrics
from app.dependencies import get_current_user
from app.models import DashboardUser
from app.reports.common import resolve_bounds
from app.reports.topics import (
    DEFAULT_LIMIT,
    MAX_LIMIT,
    topics_report,
    validate_limit,
)
from app.schemas.reports import TopicsResponse

CACHE_VERSION = "v1"

router = APIRouter()


def _cache_key(start: datetime, end: datetime, limit: int) -> str:
    payload = json.dumps(
        {
            "version": CACHE_VERSION,
            "start_time": start.astimezone(timezone.utc).isoformat(),
            "end_time": end.astimezone(timezone.utc).isoformat(),
            "limit": limit,
        },
        sort_keys=True,
        separators=(",", ":"),
    )
    digest = hashlib.sha256(payload.encode("utf-8")).hexdigest()
    return f"analytics:topics:{CACHE_VERSION}:{digest}"


def _cached_response(cached: dict | None) -> TopicsResponse | None:
    if cached is None:
        return None
    try:
        return TopicsResponse.model_validate(cached)
    except ValidationError:
        return None


@router.get(
    "/topics",
    response_model=TopicsResponse,
    summary="Most important post terms ranked by TF-IDF",
)
def topics(
    response: Response,
    start_time: datetime | None = Query(default=None),
    end_time: datetime | None = Query(default=None),
    limit: int = Query(default=DEFAULT_LIMIT, ge=1, le=MAX_LIMIT),
    db: Session = Depends(get_core_db),
    cache: JsonCache = Depends(get_cache),
    _current_user: DashboardUser = Depends(get_current_user),
) -> TopicsResponse:
    start, end = resolve_bounds(start_time, end_time)
    validate_limit(limit)
    key = _cache_key(start, end, limit)

    try:
        cached = cache.get(key)
    except CacheUnavailable:
        cache_available = False
        cached = None
    else:
        cache_available = True

    response_body = _cached_response(cached)
    if response_body is not None:
        response.headers["X-Cache"] = "HIT"
        metrics.record_cache("HIT")
        return response_body

    result = topics_report(db, start, end, limit)
    if not cache_available:
        response.headers["X-Cache"] = "BYPASS"
        metrics.record_cache("BYPASS")
        return result

    try:
        cache.set(
            key,
            result.model_dump(mode="json"),
            ttl=settings.analytics_topics_cache_ttl_seconds,
        )
    except CacheUnavailable:
        response.headers["X-Cache"] = "BYPASS"
        metrics.record_cache("BYPASS")
        return result

    response.headers["X-Cache"] = "MISS"
    metrics.record_cache("MISS")
    return result
