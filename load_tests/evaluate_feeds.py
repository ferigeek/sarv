"""Measure chronological and recommended feed latency on a running stack.

The script uses only the standard library and the credentials produced by
``seed.py``. Store generated results under ``load_tests/results/`` and summarize
them in the documentation. A recommended page identical to the chronological
page is recorded as a possible fallback, not as proof of one.
"""

from __future__ import annotations

import argparse
import csv
import json
import math
import random
import statistics
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent / "src"))

from load_tests import config, data  # noqa: E402

RESULTS_DIR = Path(__file__).resolve().parent / "results"


def request_json(
    base_url: str, path: str, token: str
) -> tuple[int, dict, float]:
    req = urllib.request.Request(f"{base_url}{path}")
    req.add_header("Authorization", f"Bearer {token}")
    started = time.perf_counter()
    try:
        with urllib.request.urlopen(req, timeout=config.REQUEST_TIMEOUT) as response:
            body = json.loads(response.read().decode() or "{}")
            return response.status, body, (time.perf_counter() - started) * 1000
    except urllib.error.HTTPError as error:
        elapsed = (time.perf_counter() - started) * 1000
        try:
            body = json.loads(error.read().decode() or "{}")
        except ValueError:
            body = {}
        return error.code, body, elapsed


def login(base_url: str, username: str, password: str) -> str:
    req = urllib.request.Request(
        f"{base_url}/api/auth/login",
        data=json.dumps({"username": username, "password": password}).encode(),
        method="POST",
    )
    req.add_header("Content-Type", "application/json")
    try:
        with urllib.request.urlopen(req, timeout=config.REQUEST_TIMEOUT) as response:
            return str(json.loads(response.read().decode())["token"])
    except (urllib.error.HTTPError, OSError, KeyError, ValueError) as error:
        raise SystemExit(f"Cannot log in as {username}: {error}")


def mean_field(items: list, *fields: str) -> float:
    values = [
        sum(int(item.get(field) or 0) for field in fields)
        for item in items
        if isinstance(item, dict)
    ]
    return round(statistics.fmean(values), 3) if values else 0.0


def percentile(values: list[float], fraction: float) -> float:
    if not values:
        return 0.0
    ordered = sorted(values)
    index = min(len(ordered) - 1, math.ceil(len(ordered) * fraction) - 1)
    return round(ordered[index], 3)


def summarize(rows: list[dict], feed: str) -> dict:
    selected = [row for row in rows if row["feed"] == feed]
    latencies = [row["latency_ms"] for row in selected if row["status"] == 200]
    duration_seconds = sum(row["latency_ms"] for row in selected) / 1000
    return {
        "requests": len(selected),
        "successes": len(latencies),
        "errors": len(selected) - len(latencies),
        "error_rate": round(
            (len(selected) - len(latencies)) / len(selected), 4
        ) if selected else 0.0,
        "mean_ms": round(statistics.fmean(latencies), 3) if latencies else 0.0,
        "p50_ms": percentile(latencies, 0.50),
        "p95_ms": percentile(latencies, 0.95),
        "p99_ms": percentile(latencies, 0.99),
        "max_ms": round(max(latencies), 3) if latencies else 0.0,
        "requests_per_second": round(len(selected) / duration_seconds, 3)
        if duration_seconds
        else 0.0,
        "mean_displayed_likes": round(
            statistics.fmean(row["mean_likes"] for row in selected), 3
        ) if selected else 0.0,
        "mean_displayed_comments": round(
            statistics.fmean(row["mean_comments"] for row in selected), 3
        ) if selected else 0.0,
        "mean_displayed_views": round(
            statistics.fmean(row["mean_views"] for row in selected), 3
        ) if selected else 0.0,
        "mean_displayed_engagement": round(
            statistics.fmean(row["mean_engagement"] for row in selected), 3
        ) if selected else 0.0,
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="Compare feed latency.")
    parser.add_argument("--base-url", default=config.BASE_URL)
    parser.add_argument("--users-file", default=str(config.USERS_FILE))
    parser.add_argument("--users", type=int, default=20)
    parser.add_argument("--rounds", type=int, default=10)
    parser.add_argument("--page-size", type=int, default=config.DEFAULT_PAGE_SIZE)
    parser.add_argument("--output", default=str(RESULTS_DIR / "feed_comparison"))
    args = parser.parse_args()

    credentials = data.load_user_credentials(Path(args.users_file))[: args.users]
    if not credentials:
        raise SystemExit(f"No credentials found in {args.users_file}; run seed.py first.")

    base_url = args.base_url.rstrip("/")
    tokens = [(username, login(base_url, username, password)) for username, password in credentials]
    rows: list[dict] = []
    rng = random.Random(42)

    for _ in range(args.rounds):
        for username, token in tokens:
            feeds = ["chronological", "recommended"]
            rng.shuffle(feeds)
            pages: dict[str, list[int]] = {}
            for feed in feeds:
                status, body, latency = request_json(
                    base_url,
                    f"/api/feed/{feed}?page=0&size={args.page_size}",
                    token,
                )
                content = body.get("content", []) if isinstance(body, dict) else []
                post_ids = [item.get("id") for item in content if isinstance(item, dict)]
                pages[feed] = post_ids
                rows.append(
                    {
                        "feed": feed,
                        "user": username,
                        "status": status,
                        "latency_ms": round(latency, 3),
                        "content_count": len(post_ids),
                        "total_elements": body.get("page", {}).get("totalElements", 0)
                        if isinstance(body, dict)
                        else 0,
                        "mean_likes": mean_field(content, "likeCount"),
                        "mean_comments": mean_field(content, "commentCount"),
                        "mean_views": mean_field(content, "viewCount"),
                        "mean_engagement": mean_field(
                            content, "likeCount", "commentCount", "viewCount"
                        ),
                        "same_as_chronological": False,
                    }
                )
            if "chronological" in pages and "recommended" in pages:
                for row in reversed(rows):
                    if row["user"] == username and row["feed"] == "recommended":
                        row["same_as_chronological"] = (
                            pages["recommended"] == pages["chronological"]
                        )
                        break

    output = Path(args.output)
    output.parent.mkdir(parents=True, exist_ok=True)
    csv_path = output.with_suffix(".csv")
    with csv_path.open("w", newline="", encoding="utf-8") as file:
        writer = csv.DictWriter(file, fieldnames=list(rows[0]))
        writer.writeheader()
        writer.writerows(rows)

    result = {
        "generated_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "base_url": base_url,
        "users": len(tokens),
        "rounds": args.rounds,
        "page_size": args.page_size,
        "summary": {
            feed: summarize(rows, feed) for feed in ("chronological", "recommended")
        },
        "recommended_pages_identical_to_chronological": sum(
            1
            for row in rows
            if row["feed"] == "recommended" and row["same_as_chronological"]
        ),
    }
    json_path = output.with_suffix(".json")
    json_path.write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(result, indent=2))
    print(f"wrote {csv_path} and {json_path}")


if __name__ == "__main__":
    main()
