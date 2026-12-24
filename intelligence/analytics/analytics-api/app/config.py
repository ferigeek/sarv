from pathlib import Path

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict
from sqlalchemy import URL

REPO_MARKERS = ("docker-compose.yaml", ".env.example")

DEFAULT_SECRET = "dev-only-change-me"


def _find_repo_root(start: Path) -> Path | None:
    for parent in start.parents:
        if any((parent / marker).exists() for marker in REPO_MARKERS):
            return parent
    return None


def _env_files() -> tuple[Path, ...]:
    repo_root = _find_repo_root(Path(__file__).resolve())
    candidates = [Path(".env")]
    if repo_root is not None:
        candidates.insert(0, repo_root / ".env")
    return tuple(candidates)


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=_env_files(),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    db_host: str = "localhost"
    db_port: int = 5432
    db_name: str = "sarv"
    db_username: str = "postgres"
    db_password: str = ""

    analytics_db_name: str = "sarv_analytics"
    analytics_secret_key: str = DEFAULT_SECRET
    analytics_token_ttl_minutes: int = 720
    analytics_cors_origins: str = "http://localhost:5173"
    analytics_query_timeout_ms: int = 30_000
    redis_url: str = "redis://localhost:6379/0"
    analytics_topics_cache_ttl_seconds: int = Field(default=300, gt=0)

    core_db_url: str | None = None
    analytics_db_url: str | None = None

    @property
    def core_engine_url(self) -> str | URL:
        if self.core_db_url:
            return self.core_db_url
        return self._database_url(self.db_name)

    @property
    def analytics_engine_url(self) -> str | URL:
        if self.analytics_db_url:
            return self.analytics_db_url
        return self._database_url(self.analytics_db_name)

    @property
    def cors_origins(self) -> list[str]:
        return [
            origin.strip()
            for origin in self.analytics_cors_origins.split(",")
            if origin.strip()
        ]

    def _database_url(self, database: str) -> URL:
        return URL.create(
            "postgresql+psycopg",
            username=self.db_username,
            password=self.db_password,
            host=self.db_host,
            port=self.db_port,
            database=database,
        )


settings = Settings()
