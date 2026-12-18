# ---------- Build stage ----------
FROM python:3.13-slim AS build

WORKDIR /app

COPY --from=ghcr.io/astral-sh/uv:latest /uv /uvx /bin/

ENV UV_COMPILE_BYTECODE=1 \
    UV_LINK_MODE=copy

COPY pyproject.toml uv.lock ./

RUN uv sync --frozen --no-install-project --no-dev


# ---------- Runtime stage ----------
FROM python:3.13-slim

WORKDIR /app

RUN useradd --create-home --shell /usr/sbin/nologin appuser

COPY --from=build --chown=appuser:appuser /app/.venv /app/.venv
COPY main.py model.py database.py scoring.py /app/
COPY artifacts/mind_recommender.pth /app/artifacts/mind_recommender.pth

ENV PATH="/app/.venv/bin:$PATH" \
    RECOMMENDATION_MODEL_PATH="/app/artifacts/mind_recommender.pth"

USER appuser

EXPOSE 8000

CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]
