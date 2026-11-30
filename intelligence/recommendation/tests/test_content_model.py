import tempfile
import unittest
from pathlib import Path

import numpy as np
from scipy.sparse import csr_matrix
from sklearn.feature_extraction.text import TfidfVectorizer

from content_model import (
    ContentModel,
    FEATURE_NAMES,
    load_content_model,
    similarity_features,
)


class StubClassifier:
    classes_ = np.asarray([0, 1])

    def predict_proba(self, features):
        positive = 1 / (1 + np.exp(-8 * (features[:, 0] + 0.5 * features[:, 1])))
        return np.column_stack((1 - positive, positive))


def fitted_vectorizer() -> TfidfVectorizer:
    vectorizer = TfidfVectorizer()
    vectorizer.fit(
        [
            "football match report",
            "football team wins",
            "cake recipe chocolate",
            "cooking pasta dinner",
            "tennis match report",
        ]
    )
    return vectorizer


class SimilarityFeaturesTest(unittest.TestCase):
    def test_no_history_produces_neutral_features(self):
        vectorizer = fitted_vectorizer()
        candidates = vectorizer.transform(["football match report"])
        features = similarity_features(csr_matrix((0, 0)), candidates)
        np.testing.assert_array_equal(features, np.zeros((1, len(FEATURE_NAMES))))

    def test_no_candidates_produces_empty_matrix(self):
        vectorizer = fitted_vectorizer()
        history = vectorizer.transform(["football match report"])
        features = similarity_features(history, csr_matrix((0, 5)))
        self.assertEqual(features.shape, (0, len(FEATURE_NAMES)))


class ContentModelTest(unittest.TestCase):
    def setUp(self):
        self.model = ContentModel(fitted_vectorizer(), StubClassifier())

    def test_candidate_matching_history_ranks_above_unrelated_content(self):
        scores = self.model.score(
            ["football match report", "football team wins"],
            ["football team wins again", "cake recipe chocolate"],
        )
        self.assertGreater(scores[0], scores[1])

    def test_cold_start_returns_neutral_scores(self):
        scores = self.model.score([], ["football match", "cake recipe"])
        self.assertEqual(scores, [0.0, 0.0])

    def test_empty_candidates_return_empty_scores(self):
        self.assertEqual(self.model.score(["football match"], []), [])

    def test_model_round_trips_through_artifact(self):
        self.model.metadata = {"dataset": "test"}
        with tempfile.TemporaryDirectory() as temp_dir:
            path = Path(temp_dir) / "model.joblib"
            self.model.save(path)
            loaded = ContentModel.load(path)

        self.assertEqual(loaded.metadata["dataset"], "test")
        original = self.model.score(["football match"], ["football team wins"])
        restored = loaded.score(["football match"], ["football team wins"])
        self.assertEqual(original, restored)

    def test_missing_artifact_loads_as_disabled_model(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            path = Path(temp_dir) / "missing.joblib"
            self.assertIsNone(load_content_model(path))


if __name__ == "__main__":
    unittest.main()
