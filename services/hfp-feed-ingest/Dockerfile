# hfp-feed-ingest. The build context is the repository root (the image needs schemas/ and the
# service directory):
#   docker build -f services/hfp-feed-ingest/Dockerfile -t hfp-feed-ingest:dev .
# Both bases carry tag and digest (scripts/checks/check_image_digests.py). The uv image's Python
# and the runtime image's Python are both 3.13 at /usr/local/bin, so the virtual environment
# copied between them keeps working.

FROM ghcr.io/astral-sh/uv:python3.13-bookworm-slim@sha256:531f855bda2c73cd6ef67d56b733b357cea384185b3022bd09f05e002cd144ca AS build

ENV UV_LINK_MODE=copy UV_PYTHON_DOWNLOADS=0
WORKDIR /app
COPY pyproject.toml uv.lock ./
COPY services/hfp-feed-ingest/pyproject.toml services/hfp-feed-ingest/pyproject.toml
# uv reads every workspace member's pyproject.toml, so the other members' are copied too.
COPY services/refinement-processor/pyproject.toml services/refinement-processor/pyproject.toml
COPY shared/libs/container-fixtures/python/pyproject.toml shared/libs/container-fixtures/python/pyproject.toml
COPY shared/libs/event-log/python/pyproject.toml shared/libs/event-log/python/pyproject.toml
COPY shared/libs/observability/python/pyproject.toml shared/libs/observability/python/pyproject.toml
RUN uv sync --frozen --no-dev --package hfp-feed-ingest

FROM python:3.13.18-slim-bookworm@sha256:f0fa218d5b06f9b9235024fa061cde2cb141f726de52134471053d2d9b5324a3

# No secret and no configuration value is set here: the manifest supplies them.
ENV PATH="/app/.venv/bin:$PATH" PYTHONUNBUFFERED=1
# pip is a package installer, which a runtime image does not use, and its vendored copies of
# certifi, urllib3 and msgpack were the source of six Trivy findings. The service's own
# dependencies come from the build stage's virtual environment.
RUN rm -rf /usr/local/lib/python3.13/site-packages/pip* /usr/local/bin/pip*
# Debian security fixes the pinned base image does not hold yet: CVE-2025-6020 (libpam),
# CVE-2026-124851 (libzstd1), CVE-2026-85091 (zlib1g), CVE-2026-136270 (glibc), CVE-2026-53613
# (util-linux) and CVE-2026-150246 (shadow). The shadow fix was adopted before the 7-day age, user
# decision 2026-12-17.
# TODO: remove this layer when a base image with these package versions or newer is pinned.
RUN apt-get update \
    && apt-get install -y --no-install-recommends --only-upgrade \
        libpam-modules=1.5.2-6+deb12u3 libpam-modules-bin=1.5.2-6+deb12u3 \
        libpam-runtime=1.5.2-6+deb12u3 libpam0g=1.5.2-6+deb12u3 \
        libzstd1=1.5.4+dfsg2-5+deb12u1 zlib1g=1:1.2.13.dfsg-1+deb12u1 \
        libc6=2.36-9+deb12u15 libc-bin=2.36-9+deb12u15 \
        bsdutils=1:2.38.1-5+deb12u4 util-linux=2.38.1-5+deb12u4 \
        util-linux-extra=2.38.1-5+deb12u4 mount=2.38.1-5+deb12u4 \
        libblkid1=2.38.1-5+deb12u4 libmount1=2.38.1-5+deb12u4 \
        libsmartcols1=2.38.1-5+deb12u4 libuuid1=2.38.1-5+deb12u4 \
        login=1:4.13.1+dfsg1-0+deb12u1 passwd=1:4.13.1+dfsg1-0+deb12u1 \
    && apt-get install -y --no-install-recommends apt-utils=2.6.2 \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY --from=build /app/.venv /app/.venv
COPY services/hfp-feed-ingest/src/hfp_feed_ingest /app/hfp_feed_ingest
COPY shared/libs/event-log/python/src/event_log_client /app/event_log_client
COPY shared/libs/observability/python/src/service_observability /app/service_observability
COPY schemas /app/schemas
# Prod's Job schema-registration runs this image, which holds no repository, to register these
# schemas.
COPY shared/libs/schema-registry/python/schema_registry.py /app/schema_registry.py
COPY contracts/event-log.json /app/contracts/event-log.json
USER 10001:10001
EXPOSE 8080
CMD ["python", "-m", "hfp_feed_ingest"]
