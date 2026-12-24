import json
import tempfile
import unittest
from pathlib import Path

import numpy as np

from content_model import ContentModel
from train_mind import (
    iter_behaviors,
    mrr_at_k,
    ndcg_at_k,
    parse_behavior_line,
    smoothed_ctr,
    train_model,
)


class BehaviorParsingTest(unittest.TestCase):
    def test_parses_history_and_labeled_impressions(self):
        behavior = parse_behavior_line(
            "1\tU1\t11/10/2019 11:30:54 AM\tN1 N2\tN3-1 N4-0 N5-1"
        )
        self.assertIsNotNone(behavior)
        self.assertEqual(behavior.user_id, "U1")
        self.assertEqual(behavior.history_ids, ("N1", "N2"))
        self.assertEqual(
            behavior.candidates,
            (("N3", 1), ("N4", 0), ("N5", 1)),
        )

    def test_invalid_lines_are_ignored(self):
        self.assertIsNone(parse_behavior_line("too\tfew\tfields"))

    def test_stride_and_limit_sample_behavior_rows(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            path = Path(temp_dir) / "behaviors.tsv"
            path.write_text(
                "\n".join(
                    [
                        f"{index}\tU{index}\ttime\t\tN{index}-1"
                        for index in range(1, 7)
                    ]
                ),
                encoding="utf-8",
            )
            behaviors = list(iter_behaviors(path, limit=2, stride=2))

        self.assertEqual([item.impression_id for item in behaviors], ["1", "3"])


class RankingMetricTest(unittest.TestCase):
    def test_ndcg_rewards_clicked_items_at_the_top(self):
        good = ndcg_at_k([1, 0], [0.9, 0.1], k=2)
        bad = ndcg_at_k([1, 0], [0.1, 0.9], k=2)
        self.assertEqual(good, 1.0)
        self.assertGreater(good, bad)

    def test_mrr_uses_rank_of_first_clicked_item(self):
        self.assertEqual(mrr_at_k([0, 1, 0], [0.9, 0.8, 0.1]), 0.5)
        self.assertEqual(mrr_at_k([0, 0], [0.9, 0.8]), 0.0)

    def test_smoothed_ctr_falls_back_to_global_rate(self):
        self.assertAlmostEqual(
            smoothed_ctr("unknown", {}, {}, global_ctr=0.05),
            0.05,
        )


class TrainModelTest(unittest.TestCase):
    def test_training_writes_loadable_model_and_metrics(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            root = Path(temp_dir)
            train_dir = root / "train"
            dev_dir = root / "dev"
            train_dir.mkdir()
            dev_dir.mkdir()

            news = [
                ("N1", "football", "Local football team wins", "The home team won"),
                ("N2", "football", "Championship match report", "Match highlights"),
                ("N3", "food", "Chocolate cake recipe", "Baking instructions"),
                ("N4", "food", "Cooking pasta dinner", "A simple recipe"),
                ("N5", "music", "Live music concert", "Concert review"),
                ("N6", "music", "New song released", "Album announcement"),
            ]
            news_text = "\n".join(
                f"{news_id}\t{category}\tsubcategory\t{title}\t{summary}\turl\t[]\t[]"
                for news_id, category, title, summary in news
            )
            (train_dir / "news.tsv").write_text(news_text + "\n", encoding="utf-8")

            behaviors = [
                "1\tU1\ttime\tN1 N2\tN3-1 N1-0 N5-0",
                "2\tU2\ttime\tN3 N4\tN3-1 N4-0 N2-0",
                "3\tU3\ttime\tN5 N6\tN6-1 N5-0 N1-0",
                "4\tU4\ttime\tN1 N3\tN1-1 N4-0 N6-0",
            ]
            behavior_text = "\n".join(behaviors) + "\n"
            (train_dir / "behaviors.tsv").write_text(
                behavior_text,
                encoding="utf-8",
            )
            (dev_dir / "behaviors.tsv").write_text(
                behavior_text,
                encoding="utf-8",
            )

            output = root / "model.joblib"
            metrics_output = root / "metrics.json"
            report = train_model(
                train_dir=train_dir,
                dev_dir=dev_dir,
                output=output,
                metrics_output=metrics_output,
                max_features=100,
                min_df=1,
                max_train_behaviors=10,
                train_stride=1,
                max_dev_behaviors=10,
                dev_stride=1,
                seed=42,
            )

            self.assertTrue(output.exists())
            self.assertTrue(metrics_output.exists())
            model = ContentModel.load(output)
            self.assertGreater(
                len(model.score(["football match"], ["football team wins"])),
                0,
            )
            self.assertIn("content_model", report["metrics"]["ranking"])
            written = json.loads(metrics_output.read_text(encoding="utf-8"))
            self.assertEqual(written["model"], str(output))


if __name__ == "__main__":
    unittest.main()
