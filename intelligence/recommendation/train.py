from collections import Counter
from pathlib import Path

import torch
from torch.utils.data import DataLoader

from model import (
    DEFAULT_MODEL_PATH,
    EMBEDDING_DIM,
    HISTORY_LIMIT,
    MAX_TOKENS,
    Recommender,
    RecommendationModel,
    tokenize,
)

DATA_DIR = Path(__file__).resolve().parents[2] / "MIND dataset" / "MINDlarge_train"
OUTPUT_PATH = DEFAULT_MODEL_PATH

VOCAB_SIZE = 10_000
MAX_BEHAVIORS = 10_000
BATCH_SIZE = 32
EPOCHS = 3
LEARNING_RATE = 1e-3
SEED = 42


def read_news(path: Path) -> tuple[dict[str, torch.Tensor], dict[str, int]]:
    rows = []
    counts = Counter()
    with open(path, encoding="utf-8") as file:
        for line in file:
            fields = line.rstrip("\n").split("\t")
            if len(fields) < 5:
                continue
            tokens = tokenize(f"{fields[3]} {fields[4]}")
            rows.append((fields[0], tokens))
            counts.update(tokens)

    vocab = {
        word: index + 1
        for index, (word, _) in enumerate(counts.most_common(VOCAB_SIZE))
    }
    news = {}
    for news_id, tokens in rows:
        ids = [vocab.get(token, 0) for token in tokens[:MAX_TOKENS]]
        ids += [0] * (MAX_TOKENS - len(ids))
        news[news_id] = torch.tensor(ids, dtype=torch.long)
    return news, vocab


def read_examples(path: Path, news: dict[str, torch.Tensor]) -> list:
    examples = []
    with open(path, encoding="utf-8") as file:
        for line in file:
            fields = line.rstrip("\n").split("\t")
            if len(fields) < 5:
                continue

            history = tuple(
                news[news_id]
                for news_id in fields[3].split()[-HISTORY_LIMIT:]
                if news_id in news
            )
            candidates = []
            labels = []
            for impression in fields[4].split():
                news_id, _, label = impression.rpartition("-")
                if news_id in news and label in ("0", "1"):
                    candidates.append(news[news_id])
                    labels.append(int(label))

            if history and candidates:
                examples.append((history, candidates, labels))
                if len(examples) >= MAX_BEHAVIORS:
                    break

    return examples


def make_batch(batch: list) -> tuple[torch.Tensor, torch.Tensor, torch.Tensor, torch.Tensor]:
    histories, candidates, labels = zip(*batch)
    max_candidates = max(len(items) for items in candidates)

    history_tensor = torch.zeros(len(batch), HISTORY_LIMIT, MAX_TOKENS, dtype=torch.long)
    candidate_tensor = torch.zeros(len(batch), max_candidates, MAX_TOKENS, dtype=torch.long)
    label_tensor = torch.zeros(len(batch), max_candidates)
    mask = torch.zeros(len(batch), max_candidates)

    for row, (history, news_items, item_labels) in enumerate(zip(histories, candidates, labels)):
        for index, tokens in enumerate(history):
            history_tensor[row, index] = tokens
        for index, tokens in enumerate(news_items):
            candidate_tensor[row, index] = tokens
            label_tensor[row, index] = item_labels[index]
            mask[row, index] = 1.0

    return history_tensor, candidate_tensor, label_tensor, mask


def train_model(vocab: dict[str, int], examples: list, output_path: Path = OUTPUT_PATH) -> None:
    if not examples:
        raise ValueError("No training examples found")

    torch.manual_seed(SEED)
    loader = DataLoader(examples, batch_size=BATCH_SIZE, shuffle=True, collate_fn=make_batch)
    network = Recommender(len(vocab) + 1, EMBEDDING_DIM)
    optimizer = torch.optim.Adam(network.parameters(), lr=LEARNING_RATE)
    loss_function = torch.nn.BCEWithLogitsLoss(reduction="none")

    for epoch in range(1, EPOCHS + 1):
        network.train()
        total_loss = 0.0
        for step, (history, candidates, labels, mask) in enumerate(loader, start=1):
            optimizer.zero_grad()
            loss = loss_function(network(history, candidates), labels)
            loss = (loss * mask).sum() / mask.sum()
            loss.backward()
            optimizer.step()
            total_loss += loss.item()
            if step % 50 == 0:
                print(f"Epoch {epoch} step {step}/{len(loader)} loss: {loss.item():.4f}")
        print(f"Epoch {epoch}/{EPOCHS} average loss: {total_loss / len(loader):.4f}")

    RecommendationModel(network, vocab).save(output_path)
    print(f"Saved model to {output_path}")


def main() -> None:
    news, vocab = read_news(DATA_DIR / "news.tsv")
    examples = read_examples(DATA_DIR / "behaviors.tsv", news)
    print(f"News: {len(news)}, vocabulary: {len(vocab)}, training examples: {len(examples)}")
    train_model(vocab, examples)


if __name__ == "__main__":
    main()
