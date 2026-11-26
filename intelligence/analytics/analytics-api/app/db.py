from collections.abc import Generator

from sqlalchemy import MetaData, create_engine
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.config import settings

NAMING_CONVENTION = {
    "ix": "ix_%(column_0_label)s",
    "uq": "uq_%(table_name)s_%(column_0_name)s",
    "ck": "ck_%(table_name)s_%(constraint_name)s",
    "fk": "fk_%(table_name)s_%(column_0_name)s_%(referred_table_name)s",
    "pk": "pk_%(table_name)s",
}


class Base(DeclarativeBase):
    metadata = MetaData(naming_convention=NAMING_CONVENTION)


core_engine = create_engine(
    settings.core_engine_url,
    pool_pre_ping=True,
    pool_size=5,
    max_overflow=5,
    connect_args={
        "options": (
            "-c default_transaction_read_only=on "
            f"-c statement_timeout={settings.analytics_query_timeout_ms}"
        )
    },
)

analytics_engine = create_engine(
    settings.analytics_engine_url,
    pool_pre_ping=True,
    pool_size=5,
    max_overflow=5,
)

CoreSession = sessionmaker(
    bind=core_engine, autoflush=False, expire_on_commit=False
)
AnalyticsSession = sessionmaker(
    bind=analytics_engine, autoflush=False, expire_on_commit=False
)


def get_core_db() -> Generator[Session, None, None]:
    with CoreSession() as session:
        yield session


def get_analytics_db() -> Generator[Session, None, None]:
    with AnalyticsSession() as session:
        yield session
