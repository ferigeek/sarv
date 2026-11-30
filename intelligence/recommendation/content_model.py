import os
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Sequence

import joblib
import numpy as np
from scipy.sparse import csr_matrix

MODEL_VERSION = 1
HISTORY_LIMIT = 20
RECENT_HISTORY_LIMIT = 5
FEATURE_NAMES = (
    "mean_history_similarity",
    "max_recent_similarity",
    "latest_similarity",
    "log_history_size",
)
DEFAULT_MODEL_PATH = Path(__file__).parent / "artifacts" / "mind_content_model.joblib"


def similarity_features(
    history_matrix: csr_matrix,
    candidate_matrix: csr_matrix,
) -> np.ndarray:
    """Build per-candidate similarity features from L2-normalized TF-IDF rows."""
    candidate_count = candidate_matrix.shape[0]
    if candidate_count == 0:
        return np.empty((0, len(FEATURE_NAMES)))

    if history_matrix.shape[0] == 0:
        return np.zeros((candidate_count, len(FEATURE_NAMES)))

    mean_history = np.asarray(history_matrix.mean(axis=0)).ravel()
    mean_norm = np.linalg.norm(mean_history)
    if mean_norm > 0:
        mean_history /= mean_norm

    mean_scores = np.asarray(candidate_matrix @ mean_history).ravel()
    recent_matrix = history_matrix[-RECENT_HISTORY_LIMIT:]
    recent_scores = (candidate_matrix @ recent_matrix.T).toarray()

    return np.column_stack(
        (
            mean_scores,
            recent_scores.max(axis=1),
            recent_scores[:, -1],
            np.full(candidate_count, np.log1p(history_matrix.shape[0])),
        )
    )


@dataclass
class ContentModel:
    vectorizer: Any
    classifier: Any
    metadata: dict[str, Any] = field(default_factory=dict)

    @classmethod
    def load(cls, path: str | Path) -> "ContentModel":
        artifact = joblib.load(path)
        required = {"vectorizer", "classifier"}
        if not isinstance(artifact, dict) or not required.issubset(artifact):
            raise ValueError(f"Invalid content model artifact: {path}")

        version = artifact.get("version")
        if version != MODEL_VERSION:
            raise ValueError(
                f"Unsupported content model version {version!r}; expected {MODEL_VERSION}"
            )

        return cls(
            vectorizer=artifact["vectorizer"],
            classifier=artifact["classifier"],
            metadata=artifact.get("metadata", {}),
        )

    def score(
        self,
        history_texts: Sequence[str],
        candidate_texts: Sequence[str],
    ) -> list[float]:
        candidate_count = len(candidate_texts)
        if candidate_count == 0:
            return []
        if not history_texts:
            return [0.0] * candidate_count

        history = list(history_texts[-HISTORY_LIMIT:])
        history_matrix = self.vectorizer.transform(history)
        candidate_matrix = self.vectorizer.transform(candidate_texts)
        features = similarity_features(history_matrix, candidate_matrix)

        probabilities = self.classifier.predict_proba(features)
        classes = list(self.classifier.classes_)
        if 1 not in classes:
            return [0.0] * candidate_count

        positive_index = classes.index(1)
        return [float(value) for value in probabilities[:, positive_index]]

    def save(self, path: str | Path) -> None:
        target = Path(path)
        target.parent.mkdir(parents=True, exist_ok=True)
        joblib.dump(
            {
                "version": MODEL_VERSION,
                "vectorizer": self.vectorizer,
                "classifier": self.classifier,
                "feature_names": list(FEATURE_NAMES),
                "metadata": self.metadata,
            },
            target,
        )


def load_content_model(path: str | Path | None = None) -> ContentModel | None:
    model_path = Path(path or os.getenv("RECOMMENDATION_MODEL_PATH", DEFAULT_MODEL_PATH))
    if not model_path.exists():
        return None
    return ContentModel.load(model_path)
