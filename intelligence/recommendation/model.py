import os
import re
from pathlib import Path

import torch
import torch.nn as nn

EMBEDDING_DIM = 64
MAX_TOKENS = 20
HISTORY_LIMIT = 10
DEFAULT_MODEL_PATH = Path(__file__).parent / "artifacts" / "mind_recommender.pth"

TOKEN_PATTERN = re.compile(r"[a-z0-9']+")


def tokenize(text: str) -> list[str]:
    return TOKEN_PATTERN.findall(text.lower())


class Recommender(nn.Module):
    def __init__(self, vocab_size: int, embedding_dim: int = EMBEDDING_DIM):
        super().__init__()
        self.embedding_dim = embedding_dim
        self.embedding = nn.Embedding(vocab_size, embedding_dim, padding_idx=0)
        self.news_layer = nn.Linear(embedding_dim, embedding_dim)
        self.head = nn.Linear(embedding_dim, 1)

    def encode_news(self, tokens: torch.Tensor) -> torch.Tensor:
        mask = (tokens != 0).unsqueeze(-1)
        vectors = self.embedding(tokens)
        mean = (vectors * mask).sum(dim=1) / mask.sum(dim=1).clamp(min=1)
        return torch.relu(self.news_layer(mean))

    def forward(self, history: torch.Tensor, candidates: torch.Tensor) -> torch.Tensor:
        batch, history_size, token_count = history.shape
        history_vectors = self.encode_news(history.reshape(batch * history_size, token_count))
        history_vectors = history_vectors.reshape(batch, history_size, -1)

        history_mask = (history != 0).any(dim=-1, keepdim=True)
        user = (history_vectors * history_mask).sum(dim=1) / history_mask.sum(dim=1).clamp(min=1)

        candidate_count = candidates.shape[1]
        candidate_vectors = self.encode_news(
            candidates.reshape(batch * candidate_count, token_count)
        ).reshape(batch, candidate_count, -1)

        logits = self.head(torch.relu(user.unsqueeze(1) * candidate_vectors))
        return logits.squeeze(-1)


class RecommendationModel:
    def __init__(self, network: Recommender, vocab: dict[str, int]):
        self.network = network.eval()
        self.vocab = vocab

    def encode(self, text: str) -> list[int]:
        return [self.vocab.get(token, 0) for token in tokenize(text)[:MAX_TOKENS]]

    @torch.no_grad()
    def score(self, history: list[str], candidates: list[str]) -> list[float]:
        if not history or not candidates:
            return [0.0] * len(candidates)

        history_items = [self.encode(text) for text in history[-HISTORY_LIMIT:]]
        history_items = [item for item in history_items if any(item)]
        if not history_items:
            return [0.0] * len(candidates)

        history_tensor = torch.zeros(1, HISTORY_LIMIT, MAX_TOKENS, dtype=torch.long)
        for index, item in enumerate(history_items):
            history_tensor[0, index, : len(item)] = torch.tensor(item)

        candidate_tensor = torch.zeros(1, len(candidates), MAX_TOKENS, dtype=torch.long)
        usable = []
        for index, text in enumerate(candidates):
            item = self.encode(text)
            has_known_tokens = any(item)
            usable.append(has_known_tokens)
            if has_known_tokens:
                candidate_tensor[0, index, : len(item)] = torch.tensor(item)

        logits = self.network(history_tensor, candidate_tensor)
        scores = torch.sigmoid(logits[0]).tolist()
        return [
            score if has_known_tokens else 0.0
            for score, has_known_tokens in zip(scores, usable)
        ]

    def save(self, path: str | Path) -> None:
        target = Path(path)
        target.parent.mkdir(parents=True, exist_ok=True)
        torch.save(
            {
                "state_dict": self.network.state_dict(),
                "vocab": self.vocab,
                "embedding_dim": self.network.embedding_dim,
            },
            target,
        )

    @classmethod
    def load(cls, path: str | Path) -> "RecommendationModel":
        checkpoint = torch.load(path, map_location="cpu", weights_only=True)
        network = Recommender(len(checkpoint["vocab"]) + 1, checkpoint["embedding_dim"])
        network.load_state_dict(checkpoint["state_dict"])
        return cls(network, checkpoint["vocab"])


def load_model(path: str | Path | None = None) -> RecommendationModel | None:
    model_path = Path(path or os.getenv("RECOMMENDATION_MODEL_PATH", DEFAULT_MODEL_PATH))
    if not model_path.exists():
        return None
    return RecommendationModel.load(model_path)
