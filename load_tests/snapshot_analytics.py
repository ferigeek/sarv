"""Capture the analytics reports used in the project evaluation documentation."""

from __future__ import annotations

import argparse
import json
import os
import time
import urllib.error
import urllib.request
from pathlib import Path

RESULTS_DIR = Path(__file__).resolve().parent / "results"

REPORTS = {
    "activity": "/api/analytics/activity?interval=1h",
    "events": "/api/analytics/events?interval=1h",
    "engagement": "/api/analytics/engagement?interval=1d",
    "peak_hours": "/api/analytics/peak-hours",
    "viewing_time": "/api/analytics/viewing-time?interval=1h",
    "feed_viewing_time": "/api/analytics/feed-viewing-time?interval=1h",
    "trending_posts": "/api/analytics/trending-posts?limit=10",
    "most_active_users": "/api/analytics/most-active-users?limit=10",
    "topics": "/api/analytics/topics?limit=20",
}


def request(url: str, token: str | None = None, payload: dict | None = None) -> dict:
    data = json.dumps(payload).encode() if payload is not None else None
    req = urllib.request.Request(url, data=data, method="POST" if data else "GET")
    req.add_header("Content-Type", "application/json")
    if token:
        req.add_header("Authorization", f"Bearer {token}")
    with urllib.request.urlopen(req, timeout=30) as response:
        return json.loads(response.read().decode())


def main() -> None:
    parser = argparse.ArgumentParser(description="Snapshot analytics report responses.")
    parser.add_argument("--base-url", default="http://localhost:8001")
    parser.add_argument("--username", default="admin")
    parser.add_argument(
        "--password",
        default=os.environ.get("ANALYTICS_ADMIN_PASSWORD", "Analytics123!"),
    )
    parser.add_argument("--output", default=str(RESULTS_DIR / "analytics_snapshot.json"))
    args = parser.parse_args()
    base_url = args.base_url.rstrip("/")

    login = request(
        f"{base_url}/api/auth/login",
        payload={"username": args.username, "password": args.password},
    )
    token = login["access_token"]
    snapshot = {
        "generated_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "base_url": base_url,
        "reports": {},
    }
    for name, path in REPORTS.items():
        try:
            snapshot["reports"][name] = request(f"{base_url}{path}", token=token)
        except urllib.error.HTTPError as error:
            snapshot["reports"][name] = {
                "error": error.code,
                "detail": error.read().decode(),
            }
    snapshot["reports"]["public_topics"] = request(
        f"{base_url}/api/analytics/public/topics"
    )

    output = Path(args.output)
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(json.dumps(snapshot, indent=2) + "\n", encoding="utf-8")
    print(f"wrote {output}")


if __name__ == "__main__":
    main()
