import json
import unittest

from redis.exceptions import ConnectionError

from app.cache import CacheUnavailable, JsonCache


class FakeRedis:
    def __init__(self) -> None:
        self.entries: dict[str, str] = {}
        self.ttls: dict[str, int] = {}
        self.read_error = False
        self.write_error = False
        self.closed = False

    def get(self, key: str) -> str | None:
        if self.read_error:
            raise ConnectionError("unavailable")
        return self.entries.get(key)

    def set(self, key: str, value: str, ex: int) -> None:
        if self.write_error:
            raise ConnectionError("unavailable")
        self.entries[key] = value
        self.ttls[key] = ex

    def close(self) -> None:
        self.closed = True


class JsonCacheTest(unittest.TestCase):
    def test_round_trips_json_values_with_a_ttl(self) -> None:
        client = FakeRedis()
        cache = JsonCache(client)

        cache.set("key", {"value": [1, 2]}, ttl=60)

        self.assertEqual(json.loads(client.entries["key"]), {"value": [1, 2]})
        self.assertEqual(client.ttls["key"], 60)
        self.assertEqual(cache.get("key"), {"value": [1, 2]})
        self.assertIsNone(cache.get("missing"))

    def test_ignores_malformed_or_non_object_values(self) -> None:
        client = FakeRedis()
        cache = JsonCache(client)

        client.entries["malformed"] = "{"
        client.entries["list"] = "[]"

        self.assertIsNone(cache.get("malformed"))
        self.assertIsNone(cache.get("list"))

    def test_read_and_write_failures_raise_cache_unavailable(self) -> None:
        client = FakeRedis()
        cache = JsonCache(client)

        client.read_error = True
        with self.assertRaises(CacheUnavailable):
            cache.get("key")

        client.read_error = False
        client.write_error = True
        with self.assertRaises(CacheUnavailable):
            cache.set("key", {}, ttl=60)

    def test_close_closes_the_client(self) -> None:
        client = FakeRedis()

        JsonCache(client).close()

        self.assertTrue(client.closed)


if __name__ == "__main__":
    unittest.main()
