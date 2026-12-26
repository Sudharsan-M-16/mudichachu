FROM python:3.12-slim@sha256:df5f432ededef71dda688441d1e57f631b2427541ac6cce5cf65da41745d3f76
COPY --from=ghcr.io/astral-sh/uv:0.13.17@sha256:8378047194bd6f361220fb1a9af9cebb3f348ae967f2c7d5997d47fc3dd64fe9 /uv /usr/local/bin/uv
WORKDIR /desk
ENV PYTHONDONTWRITEBYTECODE=1 UV_PYTHON_DOWNLOADS=never MUDICHACHU_MODE=offline MUDICHACHU_DB=/data/tasks.sqlite3
COPY pyproject.toml uv.lock ./
RUN uv sync --locked --no-dev --no-install-project --no-build --no-cache
RUN mkdir -m 0700 /data && chown 65532:65532 /data
COPY scripts/backup_tasks.py ./scripts/
COPY app/*.py ./app/
COPY web/ ./web/
USER 65532:65532
EXPOSE 8000
CMD [".venv/bin/uvicorn","app.main:app","--host","0.0.0.0","--port","8000","--workers","1","--no-proxy-headers","--no-access-log"]
