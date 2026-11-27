import json
import logging
from typing import Any

from redis import Redis
from redis.exceptions import RedisError

from app.config import settings

log = logging.getLogger(__name__)


class CacheUnavailable(RuntimeError):
    """Raised when the cache service cannot serve a request."""


class JsonCache:
    def __init__(self, client: Redis | None = None) -> None:
        self._client = client

    @property
    def client(self) -> Redis:
        if self._client is None:
            self._client = Redis.from_url(
                settings.redis_url,
                decode_responses=True,
                socket_connect_timeout=1,
                socket_timeout=1,
            )
        return self._client

    def get(self, key: str) -> dict[str, Any] | None:
        try:
            raw = self.client.get(key)
        except RedisError as exc:
            log.warning("Redis read failed: %s", exc)
            raise CacheUnavailable from exc

        if raw is None:
            return None
        try:
            value = json.loads(raw)
        except (TypeError, json.JSONDecodeError):
            log.warning("Ignoring malformed cached value for key %s", key)
            return None
        return value if isinstance(value, dict) else None

    def set(self, key: str, value: dict[str, Any], ttl: int) -> None:
        try:
            self.client.set(key, json.dumps(value), ex=ttl)
        except RedisError as exc:
            log.warning("Redis write failed: %s", exc)
            raise CacheUnavailable from exc

    def close(self) -> None:
        if self._client is None:
            return
        try:
            self._client.close()
        except RedisError as exc:
            log.warning("Redis close failed: %s", exc)


json_cache = JsonCache()


def get_cache() -> JsonCache:
    return json_cache
