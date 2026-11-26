from collections.abc import Sequence

from app.models import DashboardUser


class FakeResult:
    def __init__(self, rows: Sequence) -> None:
        if isinstance(rows, list):
            self._rows = rows
        else:
            self._rows = [rows]

    def all(self) -> list:
        return list(self._rows)

    def one(self):
        return self._rows[0]

    def scalar_one(self):
        row = self._rows[0]
        if isinstance(row, (tuple, list)):
            return row[0]
        return row


class FakeSession:
    """Queue canned result sets in the same order the report executes them."""

    def __init__(self, *results: Sequence) -> None:
        self._results = list(results)
        self.queries: list[str] = []
        self.params: list[dict] = []

    def execute(self, statement, params=None) -> FakeResult:
        self.queries.append(str(statement))
        self.params.append(params or {})
        if not self._results:
            raise AssertionError("Unexpected query: no canned result left")
        return FakeResult(self._results.pop(0))


def current_user() -> DashboardUser:
    return DashboardUser(
        id=1,
        username="tester",
        password_hash="not-used",
        is_active=True,
    )
