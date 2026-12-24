import tempfile
import unittest
from pathlib import Path

from model import Recommender, RecommendationModel, load_model, tokenize


def make_model() -> RecommendationModel:
    vocab = {"sports": 1, "news": 2, "cooking": 3, "recipe": 4}
    return RecommendationModel(Recommender(len(vocab) + 1, embedding_dim=8), vocab)


class ModelTest(unittest.TestCase):
    def test_tokenize_lowercases_and_splits_words(self):
        self.assertEqual(tokenize("Fresh Pasta, 2 bowls!"), ["fresh", "pasta", "2", "bowls"])

    def test_encode_drops_unknown_words(self):
        model = make_model()
        self.assertEqual(model.encode("Sports mystery cooking"), [1, 0, 3])

    def test_score_returns_probability_per_candidate(self):
        model = make_model()
        scores = model.score(["sports news"], ["cooking recipe", "sports news"])
        self.assertEqual(len(scores), 2)
        for score in scores:
            self.assertGreaterEqual(score, 0.0)
            self.assertLessEqual(score, 1.0)

    def test_empty_history_or_candidates_scores_zero(self):
        model = make_model()
        self.assertEqual(model.score([], ["sports news"]), [0.0])
        self.assertEqual(model.score(["sports news"], []), [])
        self.assertEqual(model.score(["unknown words"], ["sports news"]), [0.0])

    def test_candidates_without_known_tokens_score_zero(self):
        model = make_model()
        scores = model.score(["sports news"], ["", "unknown zzzz", "cooking recipe"])
        self.assertEqual(scores[:2], [0.0, 0.0])
        self.assertGreater(scores[2], 0.0)

    def test_save_and_load_round_trip(self):
        model = make_model()
        history = ["sports news"]
        candidates = ["cooking recipe", "sports news"]

        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "model.pth"
            model.save(path)
            loaded = RecommendationModel.load(path)

        self.assertEqual(loaded.score(history, candidates), model.score(history, candidates))

    def test_load_model_returns_none_when_artifact_is_missing(self):
        self.assertIsNone(load_model(Path("/tmp/does-not-exist-sarv-model.pth")))


if __name__ == "__main__":
    unittest.main()
