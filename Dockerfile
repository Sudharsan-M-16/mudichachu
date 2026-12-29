FROM python:3.12-slim@sha256:df5f432ededef71dda688441d1e57f631b2427541ac6cce5cf65da41745d3f76
COPY --from=ghcr.io/astral-sh/uv:0.13.17@sha256:8378047194bd6f361220fb1a9af9cebb3f348ae967f2c7d5997d47fc3dd64fe9 /uv /usr/local/bin/uv
WORKDIR /desk
ENV PYTHONDONTWRITEBYTECODE=1 UV_PYTHON_DOWNLOADS=never MUDICHACHU_MODE=offline MUDICHACHU_DB=/data/tasks.sqlite3
COPY pyproject.toml uv.lock ./
RUN uv sync --locked --extra postgres --no-dev --no-install-project --no-build --no-cache
RUN mkdir -m 0700 /data && chown 65532:65532 /data
COPY scripts/backup_tasks.py scripts/render_desk.py scripts/render_host.py scripts/render_neon.py ./scripts/
COPY app/*.py ./app/
COPY web/ ./web/
# COPY retains the checkout's umask. Keep only the shipped code readable.
RUN .venv/bin/python -m compileall -q .venv/lib/python3.12/site-packages app scripts && chmod -R a=rX /desk/app /desk/scripts /desk/web
USER 65532:65532
EXPOSE 8000
CMD [".venv/bin/python","-m","scripts.render_desk","serve"]
