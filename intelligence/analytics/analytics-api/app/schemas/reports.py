from datetime import datetime

from pydantic import BaseModel, Field


class PeakHour(BaseModel):
    hour: int = Field(ge=0, le=23)
    event_count: int
    active_users: int


class ActivityBucket(BaseModel):
    period_start: datetime
    active_users: int
    event_count: int


class ActivityResponse(BaseModel):
    start_time: datetime
    end_time: datetime
    interval: str
    active_users: int
    busiest_hour: PeakHour
    buckets: list[ActivityBucket]


class EventTypeCount(BaseModel):
    event_type: str
    count: int


class EventBucket(BaseModel):
    period_start: datetime
    counts: dict[str, int]


class EventsResponse(BaseModel):
    start_time: datetime
    end_time: datetime
    interval: str
    total_events: int
    by_type: list[EventTypeCount]
    top_types: list[EventTypeCount]
    buckets: list[EventBucket]


class EngagementTotals(BaseModel):
    active_users: int
    new_users: int
    returning_users: int


class EngagementBucket(BaseModel):
    period_start: datetime
    active_users: int
    new_users: int
    returning_users: int


class EngagementResponse(BaseModel):
    start_time: datetime
    end_time: datetime
    interval: str
    totals: EngagementTotals
    buckets: list[EngagementBucket]


class PeakHoursResponse(BaseModel):
    start_time: datetime
    end_time: datetime
    timezone: str
    peak_hour: PeakHour
    buckets: list[PeakHour]


class ViewingStats(BaseModel):
    average_duration_ms: float | None
    samples: int


class ViewingBucket(BaseModel):
    period_start: datetime
    average_duration_ms: float | None
    samples: int
    by_source: dict[str, ViewingStats]


class ViewingTimeResponse(BaseModel):
    start_time: datetime
    end_time: datetime
    interval: str
    overall: ViewingStats
    by_source: dict[str, ViewingStats]
    buckets: list[ViewingBucket]


class FeedViewingStats(BaseModel):
    average_duration_ms: float | None
    samples: int


class FeedViewingBucket(BaseModel):
    period_start: datetime
    average_duration_ms: float | None
    samples: int


class FeedViewingTimeResponse(BaseModel):
    start_time: datetime
    end_time: datetime
    interval: str
    overall: FeedViewingStats
    buckets: list[FeedViewingBucket]


class TrendingPost(BaseModel):
    post_id: int
    user_id: int
    username: str
    display_name: str
    content: str
    created_at: datetime
    view_count: int
    like_count: int
    dislike_count: int
    comment_count: int
    engagement_score: int


class TrendingPostsResponse(BaseModel):
    start_time: datetime
    end_time: datetime
    limit: int
    posts: list[TrendingPost]


class ActiveUser(BaseModel):
    user_id: int
    username: str
    display_name: str
    event_count: int


class MostActiveUsersResponse(BaseModel):
    start_time: datetime
    end_time: datetime
    limit: int
    users: list[ActiveUser]


class TopicTerm(BaseModel):
    term: str
    score: float
    document_frequency: int


class TopicsResponse(BaseModel):
    start_time: datetime
    end_time: datetime
    limit: int
    post_count: int
    topics: list[TopicTerm]
    summary: str
