import argparse
import json
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path
from typing import Iterator, Sequence

import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression

from content_model import (
    DEFAULT_MODEL_PATH,
    FEATURE_NAMES,
    HISTORY_LIMIT,
    ContentModel,
    similarity_features,
)


@dataclass(frozen=True)
class Behavior:
    impression_id: str
    user_id: str
    timestamp: str
    history_ids: tuple[str, ...]
    candidates: tuple[tuple[str, int], ...]


def read_news(path: str | Path) -> tuple[list[str], list[str]]:
    news_ids: list[str] = []
    texts: list[str] = []
    with open(path, encoding="utf-8") as news_file:
        for line in news_file:
            fields = line.rstrip("\n").split("\t")
            if len(fields) < 5:
                continue
            news_ids.append(fields[0])
            texts.append(f"{fields[3]} {fields[4]}".strip())
    return news_ids, texts


def parse_behavior_line(line: str) -> Behavior | None:
    fields = line.rstrip("\n").split("\t")
    if len(fields) < 5:
        return None

    history_ids = tuple(fields[3].split()) if fields[3] else ()
    candidates = []
    for impression in fields[4].split():
        try:
            news_id, label = impression.rsplit("-", 1)
            parsed_label = int(label)
        except ValueError:
            continue
        if parsed_label in (0, 1):
            candidates.append((news_id, parsed_label))

    return Behavior(
        impression_id=fields[0],
        user_id=fields[1],
        timestamp=fields[2],
        history_ids=history_ids,
        candidates=tuple(candidates),
    )


def iter_behaviors(
    path: str | Path,
    limit: int | None = None,
    stride: int = 1,
) -> Iterator[Behavior]:
    if stride < 1:
        raise ValueError("stride must be at least 1")

    selected = 0
    with open(path, encoding="utf-8") as behavior_file:
        for line_number, line in enumerate(behavior_file):
            if line_number % stride != 0:
                continue
            behavior = parse_behavior_line(line)
            if behavior is not None:
                yield behavior
                selected += 1
                if limit is not None and selected >= limit:
                    return


def iter_examples(
    behaviors: Iterator[Behavior],
    news_index: dict[str, int],
    news_matrix,
) -> Iterator[tuple[np.ndarray, np.ndarray, list[str]]]:
    for behavior in behaviors:
        history_indices = [
            news_index[news_id]
            for news_id in behavior.history_ids[-HISTORY_LIMIT:]
            if news_id in news_index
        ]
        candidate_rows = [
            (news_index[news_id], label, news_id)
            for news_id, label in behavior.candidates
            if news_id in news_index
        ]
        if not history_indices or not candidate_rows:
            continue

        candidate_indices = [row[0] for row in candidate_rows]
        labels = np.asarray([row[1] for row in candidate_rows], dtype=np.int8)
        candidate_ids = [row[2] for row in candidate_rows]
        features = similarity_features(
            news_matrix[history_indices],
            news_matrix[candidate_indices],
        )
        yield features, labels, candidate_ids


def ndcg_at_k(labels: Sequence[int], scores: Sequence[float], k: int = 10) -> float:
    order = np.argsort(-np.asarray(scores), kind="stable")[:k]
    gains = np.asarray(labels)[order]
    discounts = 1 / np.log2(np.arange(2, len(gains) + 2))
    dcg = float(np.sum(gains * discounts))

    ideal = np.sort(np.asarray(labels))[::-1][:k]
    ideal_discounts = 1 / np.log2(np.arange(2, len(ideal) + 2))
    idcg = float(np.sum(ideal * ideal_discounts))
    return dcg / idcg if idcg > 0 else 0.0


def mrr_at_k(labels: Sequence[int], scores: Sequence[float], k: int = 10) -> float:
    order = np.argsort(-np.asarray(scores), kind="stable")[:k]
    for rank, index in enumerate(order, start=1):
        if labels[index] == 1:
            return 1.0 / rank
    return 0.0


def train_model(
    train_dir: str | Path,
    dev_dir: str | Path,
    output: str | Path,
    metrics_output: str | Path,
    max_features: int,
    min_df: int,
    max_train_behaviors: int | None,
    train_stride: int,
    max_dev_behaviors: int | None,
    dev_stride: int,
    seed: int,
) -> dict:
    train_dir = Path(train_dir)
    dev_dir = Path(dev_dir)

    news_ids, news_texts = read_news(train_dir / "news.tsv")
    if not news_ids:
        raise ValueError("No news rows found in the training dataset")

    vectorizer = TfidfVectorizer(
        stop_words="english",
        max_features=max_features,
        min_df=min_df,
        sublinear_tf=True,
    )
    news_matrix = vectorizer.fit_transform(news_texts)
    news_index = {news_id: index for index, news_id in enumerate(news_ids)}

    train_examples: list[np.ndarray] = []
    train_labels: list[np.ndarray] = []
    impressions: dict[str, int] = {}
    clicks: dict[str, int] = {}

    for features, labels, candidate_ids in iter_examples(
        iter_behaviors(
            train_dir / "behaviors.tsv",
            limit=max_train_behaviors,
            stride=train_stride,
        ),
        news_index,
        news_matrix,
    ):
        train_examples.append(features)
        train_labels.append(labels)
        for news_id, label in zip(candidate_ids, labels):
            impressions[news_id] = impressions.get(news_id, 0) + 1
            clicks[news_id] = clicks.get(news_id, 0) + int(label)

    if not train_examples:
        raise ValueError("No training examples could be built from the dataset")

    features = np.vstack(train_examples)
    labels = np.concatenate(train_labels)
    if len(np.unique(labels)) < 2:
        raise ValueError("Training data contains only one label class")

    classifier = LogisticRegression(
        max_iter=300,
        random_state=seed,
        solver="lbfgs",
    )
    classifier.fit(features, labels)

    total_impressions = sum(impressions.values())
    total_clicks = sum(clicks.values())
    global_ctr = total_clicks / total_impressions if total_impressions else 0.0
    metrics = evaluate_model(
        iter_behaviors(
            dev_dir / "behaviors.tsv",
            limit=max_dev_behaviors,
            stride=dev_stride,
        ),
        news_index,
        news_matrix,
        classifier,
        impressions,
        clicks,
        global_ctr,
    )
    metrics["train_examples"] = int(len(labels))
    metrics["train_impressions"] = int(sum(len(part) for part in train_labels))
    metrics["train_behaviors_used"] = len(train_examples)

    trained_at = datetime.now(timezone.utc).isoformat()
    metadata = {
        "trained_at": trained_at,
        "dataset": "MINDlarge",
        "history_limit": HISTORY_LIMIT,
        "features": list(FEATURE_NAMES),
        "max_features": max_features,
        "min_df": min_df,
        "train_behaviors_limit": max_train_behaviors,
        "train_stride": train_stride,
        "dev_behaviors_limit": max_dev_behaviors,
        "dev_stride": dev_stride,
        "metrics": metrics,
    }
    ContentModel(vectorizer, classifier, metadata).save(output)

    report = {
        "model": str(output),
        "trained_at": trained_at,
        "weights": {
            name: float(weight)
            for name, weight in zip(FEATURE_NAMES, classifier.coef_[0])
        },
        "intercept": float(classifier.intercept_[0]),
        "metrics": metrics,
    }
    metrics_path = Path(metrics_output)
    metrics_path.parent.mkdir(parents=True, exist_ok=True)
    metrics_path.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    return report


def evaluate_model(
    behaviors: Iterator[Behavior],
    news_index: dict[str, int],
    news_matrix,
    classifier,
    impressions: dict[str, int],
    clicks: dict[str, int],
    global_ctr: float,
) -> dict:
    scores: dict[str, list[float]] = {
        "content_model": [],
        "cosine_similarity": [],
        "popularity": [],
    }
    ndcg_scores: dict[str, list[float]] = {name: [] for name in scores}
    mrr_scores: dict[str, list[float]] = {name: [] for name in scores}
    evaluated = 0

    for features, labels, candidate_ids in iter_examples(
        behaviors,
        news_index,
        news_matrix,
    ):
        if not np.any(labels):
            continue

        content_probabilities = classifier.predict_proba(features)[:, 1]
        popularity_scores = np.asarray(
            [
                smoothed_ctr(news_id, impressions, clicks, global_ctr)
                for news_id in candidate_ids
            ]
        )
        run_scores = {
            "content_model": content_probabilities,
            "cosine_similarity": features[:, 0],
            "popularity": popularity_scores,
        }

        for name, values in run_scores.items():
            ndcg_scores[name].append(ndcg_at_k(labels, values))
            mrr_scores[name].append(mrr_at_k(labels, values))
        evaluated += 1

    result = {
        "dev_impressions": evaluated,
        "ranking": {},
    }
    for name in scores:
        if evaluated:
            result["ranking"][name] = {
                "ndcg@10": round(float(np.mean(ndcg_scores[name])), 4),
                "mrr@10": round(float(np.mean(mrr_scores[name])), 4),
            }
        else:
            result["ranking"][name] = {"ndcg@10": 0.0, "mrr@10": 0.0}
    return result


def smoothed_ctr(
    news_id: str,
    impressions: dict[str, int],
    clicks: dict[str, int],
    global_ctr: float,
    smoothing: float = 10.0,
) -> float:
    news_impressions = impressions.get(news_id, 0)
    return (clicks.get(news_id, 0) + smoothing * global_ctr) / (
        news_impressions + smoothing
    )


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Train the MIND content relevance model.",
    )
    parser.add_argument("--train-dir", required=True, type=Path)
    parser.add_argument("--dev-dir", required=True, type=Path)
    parser.add_argument("--output", type=Path, default=DEFAULT_MODEL_PATH)
    parser.add_argument(
        "--metrics-output",
        type=Path,
        default=DEFAULT_MODEL_PATH.with_name("mind_metrics.json"),
    )
    parser.add_argument("--max-features", type=int, default=20_000)
    parser.add_argument("--min-df", type=int, default=2)
    parser.add_argument("--max-train-behaviors", type=int, default=50_000)
    parser.add_argument("--train-stride", type=int, default=1)
    parser.add_argument("--max-dev-behaviors", type=int, default=5_000)
    parser.add_argument("--dev-stride", type=int, default=1)
    parser.add_argument("--seed", type=int, default=42)
    return parser.parse_args()


def main() -> None:
    args = parse_args()
    report = train_model(
        train_dir=args.train_dir,
        dev_dir=args.dev_dir,
        output=args.output,
        metrics_output=args.metrics_output,
        max_features=args.max_features,
        min_df=args.min_df,
        max_train_behaviors=(
            args.max_train_behaviors if args.max_train_behaviors > 0 else None
        ),
        train_stride=args.train_stride,
        max_dev_behaviors=args.max_dev_behaviors if args.max_dev_behaviors > 0 else None,
        dev_stride=args.dev_stride,
        seed=args.seed,
    )
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
