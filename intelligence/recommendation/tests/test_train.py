import io
import tempfile
import unittest
from contextlib import redirect_stdout
from pathlib import Path
from unittest.mock import patch

import train
from model import RecommendationModel


class TrainTest(unittest.TestCase):
    def write_dataset(self, directory: Path) -> tuple[Path, Path]:
        news = directory / "news.tsv"
        news.write_text(
            "N1\tsports\tsoccer\tTeam wins final\tA late goal decided the match\n"
            "N2\tfood\tcooking\tQuick pasta recipe\tBoil pasta and add sauce\n"
            "N3\ttech\tmobile\tNew phone released\tThe phone has a longer battery\n",
            encoding="utf-8",
        )
        behaviors = directory / "behaviors.tsv"
        behaviors.write_text(
            "1\tU1\t11/10/2019 11:30:54 AM\tN1\tN1-1 N2-0 N3-0\n"
            "2\tU2\t11/10/2019 12:30:54 AM\tN2\tN2-1 N1-0\n",
            encoding="utf-8",
        )
        return news, behaviors

    def test_read_news_and_examples_build_training_data(self):
        with tempfile.TemporaryDirectory() as directory:
            news_path, behaviors_path = self.write_dataset(Path(directory))
            news, vocab = train.read_news(news_path)
            examples = train.read_examples(behaviors_path, news)

        self.assertIn("pasta", vocab)
        self.assertEqual(len(news), 3)
        self.assertEqual(len(examples), 2)
        self.assertEqual(examples[0][2], [1, 0, 0])
        self.assertEqual(examples[1][2], [1, 0])

    def test_training_writes_loadable_artifact_and_prints_losses(self):
        with tempfile.TemporaryDirectory() as directory:
            news_path, behaviors_path = self.write_dataset(Path(directory))
            news, vocab = train.read_news(news_path)
            examples = train.read_examples(behaviors_path, news)
            output = Path(directory) / "model.pth"

            stdout = io.StringIO()
            with (
                patch.object(train, "EPOCHS", 1),
                patch.object(train, "BATCH_SIZE", 2),
                redirect_stdout(stdout),
            ):
                train.train_model(vocab, examples, output_path=output)

            self.assertTrue(output.exists())
            model = RecommendationModel.load(output)

        self.assertIn("average loss", stdout.getvalue())
        scores = model.score(["Team wins final"], ["Quick pasta recipe", "Team wins final"])
        self.assertEqual(len(scores), 2)
        self.assertTrue(all(0.0 <= score <= 1.0 for score in scores))


if __name__ == "__main__":
    unittest.main()
