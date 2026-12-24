import unittest
from datetime import datetime, timedelta, timezone
from unittest.mock import patch

import database

UTC = timezone.utc
NOW = datetime(2026, 1, 10, 12, 0, tzinfo=UTC)


class RecordingCursor:
    def __init__(self, rows):
        self.rows = rows
        self.executed = []

    def __enter__(self):
        return self

    def __exit__(self, exc_type, exc, traceback):
        return False

    def execute(self, query, params=None):
        self.executed.append((query, params))

    def fetchall(self):
        return self.rows

    def fetchone(self):
        return self.rows[0] if self.rows else None


class FakeConnection:
    def __init__(self, rows):
        self.cursor_instance = RecordingCursor(rows)

    def __enter__(self):
        return self

    def __exit__(self, exc_type, exc, traceback):
        return False

    def cursor(self):
        return self.cursor_instance


class DatabaseTest(unittest.TestCase):
    def test_get_candidate_posts_maps_rows_and_filters_parameters(self):
        connection = FakeConnection(
            [("123", 10, 5, 2, 20, NOW, "post text", True)]
        )

        with patch.object(database, "get_connection", return_value=connection):
            posts = database.get_candidate_posts("7", limit=50)

        self.assertEqual(len(posts), 1)
        post = posts[0]
        self.assertEqual(post.post_id, "123")
        self.assertEqual(post.author_id, "10")
        self.assertEqual(post.like_count, 5)
        self.assertEqual(post.dislike_count, 2)
        self.assertEqual(post.view_count, 20)
        self.assertEqual(post.created_at, NOW)
        self.assertEqual(post.content, "post text")
        self.assertTrue(post.from_followed)

        query, params = connection.cursor_instance.executed[0]
        self.assertEqual(params, ("7", 50))
        self.assertIn("f.follower_id = %s::bigint", query)
        self.assertNotIn("follower_id::text", query)
        self.assertIn("p.type = 'NORMAL'", query)
        self.assertIn("p.deleted_at IS NULL", query)
        self.assertIn("ORDER BY from_followed DESC", query)

    def test_get_liked_post_contents_returns_history_with_limit(self):
        connection = FakeConnection([("liked one",), ("liked two",)])

        with patch.object(database, "get_connection", return_value=connection):
            contents = database.get_liked_post_contents("7")

        self.assertEqual(contents, ["liked one", "liked two"])
        query, params = connection.cursor_instance.executed[0]
        self.assertEqual(params, ("7", 20))
        self.assertIn("r.user_id = %s::bigint", query)
        self.assertNotIn("user_id::text", query)
        self.assertIn("r.reaction_type = 1", query)
        self.assertIn("ORDER BY r.created_at DESC", query)

    def test_get_author_interaction_weights_returns_weighted_authors(self):
        connection = FakeConnection([("10", 3.5), ("11", 1.0)])

        with patch.object(database, "get_connection", return_value=connection):
            weights = database.get_author_interaction_weights("7", now=NOW)

        self.assertEqual(weights, {"10": 3.5, "11": 1.0})
        query, params = connection.cursor_instance.executed[0]
        self.assertEqual(
            params,
            (database.VIEW_INTERACTION_WEIGHT, "7", NOW - timedelta(days=90)),
        )
        self.assertIn("e.user_id = %s::bigint", query)
        self.assertIn("'QUOTE_POST'", query)
        self.assertIn("GROUP BY author_id", query)

    def test_check_database_returns_true_when_query_succeeds(self):
        connection = FakeConnection([(1,)])

        with patch.object(database, "get_connection", return_value=connection):
            self.assertTrue(database.check_database())

        query, params = connection.cursor_instance.executed[0]
        self.assertEqual(query, "SELECT 1")
        self.assertIsNone(params)


if __name__ == "__main__":
    unittest.main()
