import tempfile
import unittest
from pathlib import Path

from app.config import _env_files, _find_repo_root


class FindRepoRootTest(unittest.TestCase):
    def test_finds_the_repository_root_from_nested_source(self) -> None:
        root = _find_repo_root(Path(__file__).resolve())

        self.assertIsNotNone(root)
        self.assertTrue((root / "docker-compose.yaml").exists())

    def test_returns_none_when_the_layout_has_no_repository_marker(self) -> None:
        self.assertIsNone(_find_repo_root(Path("/app/app/config.py")))

    def test_returns_none_for_a_shallow_marker_free_tree(self) -> None:
        with tempfile.TemporaryDirectory() as raw:
            module = Path(raw) / "app" / "config.py"
            module.parent.mkdir(parents=True)
            module.touch()

            self.assertIsNone(_find_repo_root(module))


class EnvFilesTest(unittest.TestCase):
    def test_looks_at_the_repository_env_and_then_the_working_directory(self) -> None:
        files = _env_files()

        self.assertEqual(files[-1], Path(".env"))
        self.assertTrue(files[0].is_absolute())
        self.assertEqual(files[0].name, ".env")
