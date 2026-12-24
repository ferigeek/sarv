import logging

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.db import get_analytics_db, get_core_db

log = logging.getLogger(__name__)

router = APIRouter()


@router.get("/health", tags=["health"])
def health(
    core_db: Session = Depends(get_core_db),
    analytics_db: Session = Depends(get_analytics_db),
) -> dict[str, str]:
    try:
        core_db.execute(text("SELECT 1"))
        analytics_db.execute(text("SELECT 1"))
    except Exception as exc:  # pragma: no cover - depends on live databases
        log.warning("Health check failed: %s", exc)
        raise HTTPException(status_code=503, detail="Database unavailable") from exc
    return {"status": "ok"}
