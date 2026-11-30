import logging
import time
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import PlainTextResponse

from app.cache import json_cache
from app.config import DEFAULT_SECRET, settings
from app.db import analytics_engine, core_engine
from app.errors import register_exception_handlers
from app.metrics import metrics
from app.routers import (
    activity,
    auth,
    engagement,
    events,
    feed_viewing_time,
    health,
    peak_hours,
    topics,
    trending_posts,
    users,
    viewing_time,
)

log = logging.getLogger("analytics")


@asynccontextmanager
async def lifespan(app: FastAPI):
    if settings.analytics_secret_key == DEFAULT_SECRET:
        log.warning(
            "ANALYTICS_SECRET_KEY is using the development default. "
            "Set a long random value before deploying."
        )
    yield
    json_cache.close()
    core_engine.dispose()
    analytics_engine.dispose()


app = FastAPI(
    title="Sarv Analytics API",
    version="0.1.0",
    description="Read-only analytics reports for the Sarv platform dashboard.",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["X-Cache"],
)

register_exception_handlers(app)


@app.middleware("http")
async def observe_requests(request: Request, call_next):
    started = time.perf_counter()
    response = await call_next(request)
    route = request.scope.get("route")
    path = getattr(route, "path", "unmatched")
    metrics.record_request(
        request.method,
        path,
        response.status_code,
        time.perf_counter() - started,
    )
    return response


@app.get("/metrics", include_in_schema=False)
def prometheus_metrics() -> PlainTextResponse:
    return PlainTextResponse(
        metrics.render(),
        media_type="text/plain; version=0.0.4; charset=utf-8",
    )


app.include_router(health.router)
app.include_router(auth.router, prefix="/api/auth", tags=["auth"])
app.include_router(activity.router, prefix="/api/analytics", tags=["analytics"])
app.include_router(peak_hours.router, prefix="/api/analytics", tags=["analytics"])
app.include_router(events.router, prefix="/api/analytics", tags=["analytics"])
app.include_router(engagement.router, prefix="/api/analytics", tags=["analytics"])
app.include_router(viewing_time.router, prefix="/api/analytics", tags=["analytics"])
app.include_router(feed_viewing_time.router, prefix="/api/analytics", tags=["analytics"])
app.include_router(users.router, prefix="/api/analytics", tags=["analytics"])
app.include_router(
    trending_posts.router, prefix="/api/analytics", tags=["analytics"]
)
app.include_router(topics.router, prefix="/api/analytics", tags=["analytics"])
