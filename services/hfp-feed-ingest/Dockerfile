# hfp-feed-ingest. The build context is the repository root (the image needs schemas/ and the
# service directory):
#   docker build -f services/hfp-feed-ingest/Dockerfile -t hfp-feed-ingest:dev .
# Both bases carry tag and digest (scripts/checks/check_image_digests.py). The uv image's Python
# and the runtime image's Python are both 3.13 at /usr/local/bin, so the virtual environment
# copied between them keeps working.

FROM ghcr.io/astral-sh/uv:python3.13-bookworm-slim@sha256:531f855bda2c73cd6ef67d56b733b357cea384185b3022bd09f05e002cd144ca AS build

ENV UV_LINK_MODE=copy UV_PYTHON_DOWNLOADS=0
WORKDIR /app
# The workspace root and its one uv.lock, then only the member being built.
COPY pyproject.toml uv.lock ./
COPY services/hfp-feed-ingest/pyproject.toml services/hfp-feed-ingest/pyproject.toml
RUN uv sync --frozen --no-dev --package hfp-feed-ingest

FROM python:3.13.15-slim-bookworm@sha256:2325bb286ec344af3e5898cc224b5844e2707ac6e26b1632516fd3edc84a5e26

# No secret and no configuration value is set here: the manifest supplies them (plan 01-16).
ENV PATH="/app/.venv/bin:$PATH" PYTHONUNBUFFERED=1
RUN useradd --system --uid 10001 --no-create-home ingest
WORKDIR /app
COPY --from=build /app/.venv /app/.venv
COPY services/hfp-feed-ingest/hfp_feed_ingest /app/hfp_feed_ingest
COPY schemas /app/schemas
USER 10001
EXPOSE 8080
CMD ["python", "-m", "hfp_feed_ingest"]
