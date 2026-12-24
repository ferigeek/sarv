from datetime import datetime

from sklearn.feature_extraction.text import TfidfVectorizer
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.errors import ReportValidationError
from app.reports.common import resolve_bounds
from app.schemas.reports import TopicTerm, TopicsResponse

DEFAULT_LIMIT = 20
MAX_LIMIT = 50

TOKEN_PATTERN = r"(?u)\b\w\w+\b"
EMPTY_SUMMARY = "No post text is available for the selected range."


def validate_limit(limit: int) -> None:
    if not 1 <= limit <= MAX_LIMIT:
        raise ReportValidationError(
            f"Invalid limit {limit!r}: expected 1..{MAX_LIMIT}"
        )


def _summary(topics: list[TopicTerm]) -> str:
    if not topics:
        return EMPTY_SUMMARY
    terms = ", ".join(topic.term for topic in topics[:3])
    return f"Dominant topics: {terms}."


def topics_report(
    db: Session,
    start_time: datetime | None,
    end_time: datetime | None,
    limit: int,
) -> TopicsResponse:
    start, end = resolve_bounds(start_time, end_time)
    validate_limit(limit)

    rows = db.execute(
        text(
            """
            SELECT content
            FROM posts
            WHERE created_at >= :start_time
              AND created_at < :end_time
              AND deleted_at IS NULL
              AND content IS NOT NULL
              AND BTRIM(content) <> ''
            """
        ),
        {"start_time": start, "end_time": end},
    ).all()
    documents = [str(content) for (content,) in rows]

    topics: list[TopicTerm] = []
    if documents:
        vectorizer = TfidfVectorizer(
            stop_words="english",
            token_pattern=TOKEN_PATTERN,
        )
        try:
            matrix = vectorizer.fit_transform(documents)
        except ValueError:
            matrix = None

        if matrix is not None:
            terms = vectorizer.get_feature_names_out()
            scores = matrix.sum(axis=0).flat
            frequencies = (matrix > 0).sum(axis=0).flat
            ranked = sorted(
                (
                    (str(term), float(score), int(frequency))
                    for term, score, frequency in zip(
                        terms, scores, frequencies, strict=True
                    )
                ),
                key=lambda item: (-item[1], item[0]),
            )[:limit]
            topics = [
                TopicTerm(term=term, score=score, document_frequency=frequency)
                for term, score, frequency in ranked
            ]

    return TopicsResponse(
        start_time=start,
        end_time=end,
        limit=limit,
        post_count=len(documents),
        topics=topics,
        summary=_summary(topics),
    )
