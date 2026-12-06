# refinement-processor. The build context is the repository root (the image needs project.toml and
# the service directory):
#   docker build -f services/refinement-processor/Dockerfile -t refinement-processor:dev .
# Every base carries tag and digest (scripts/checks/check_image_digests.py), the same ones as the
# other two Dockerfiles, so no image beyond theirs is pulled. The uv image's Python and the runtime
# image's Python are both 3.13 at /usr/local/bin, so the virtual environment copied between them
# keeps working. The JRE comes from the console-server's Temurin digest.
#
# The pyspark wheel ships about 290 jars and a Kafka-to-Kafka job loads few of them (phase 3 D-19).
# The jars it never loads are deleted, jars with a patched release are replaced by it, and the
# Kafka and Avro connectors, which pyspark does not contain, are added. Every download is held by
# its SHA-256 (jars.txt), taken from Maven Central and checked against Central's .sha1. The shaded
# jars inside spark-core and the Hadoop client cannot be swapped; their findings are accepted in
# .trivyignore.yaml.
#
# The jars are fetched by fetch_jars.py and not by `ADD --checksum`: that flag needs BuildKit, and
# the Docker on the development host has no buildx, so its legacy builder rejects the Dockerfile.

FROM eclipse-temurin:21-jre-jammy@sha256:a8bff88f760e87e0c8844f8461f807c203fd5e8f78c951c843024647e965eaf5 AS jre

FROM python:3.13.18-slim-bookworm@sha256:f0fa218d5b06f9b9235024fa061cde2cb141f726de52134471053d2d9b5324a3 AS jars
COPY services/refinement-processor/fetch_jars.py services/refinement-processor/jars.txt /fetch/
RUN python /fetch/fetch_jars.py /fetch/jars.txt /jars

FROM ghcr.io/astral-sh/uv:python3.13-bookworm-slim@sha256:531f855bda2c73cd6ef67d56b733b357cea384185b3022bd09f05e002cd144ca AS build

ENV UV_LINK_MODE=copy UV_PYTHON_DOWNLOADS=0
WORKDIR /app
COPY pyproject.toml uv.lock ./
# uv reads every workspace member's pyproject.toml, so the other member's is copied too.
COPY services/hfp-feed-ingest/pyproject.toml services/hfp-feed-ingest/pyproject.toml
COPY services/refinement-processor/pyproject.toml services/refinement-processor/pyproject.toml
RUN uv sync --frozen --no-dev --package refinement-processor

FROM python:3.13.18-slim-bookworm@sha256:f0fa218d5b06f9b9235024fa061cde2cb141f726de52134471053d2d9b5324a3

# No secret and no configuration value is set here: the manifest supplies them.
ENV JAVA_HOME=/opt/java/openjdk \
    PATH="/app/.venv/bin:/opt/java/openjdk/bin:$PATH" \
    PYSPARK_PYTHON=/app/.venv/bin/python \
    PYTHONPATH=/app \
    PYTHONUNBUFFERED=1 \
    PYSPARK_JARS=/app/.venv/lib/python3.13/site-packages/pyspark/jars
# pip is a package installer, which a runtime image does not use, and its vendored copies of
# certifi, urllib3 and msgpack were the source of six Trivy findings. The service's own
# dependencies come from the build stage's virtual environment.
RUN rm -rf /usr/local/lib/python3.13/site-packages/pip* /usr/local/bin/pip*
# CVE-2025-6020 is fixed in Debian's 1.5.2-6+deb12u3, CVE-2026-124851 in libzstd1
# 1.5.4+dfsg2-5+deb12u1 and CVE-2026-85091 in zlib1g 1:1.2.13.dfsg-1+deb12u1; the base image's digest
# holds none of them yet. Remove this layer when a base image with those versions or newer is pinned.
RUN apt-get update \
    && apt-get install -y --no-install-recommends --only-upgrade \
        libpam-modules=1.5.2-6+deb12u3 libpam-modules-bin=1.5.2-6+deb12u3 \
        libpam-runtime=1.5.2-6+deb12u3 libpam0g=1.5.2-6+deb12u3 \
        libzstd1=1.5.4+dfsg2-5+deb12u1 zlib1g=1:1.2.13.dfsg-1+deb12u1 \
    && apt-get install -y --no-install-recommends apt-utils=2.6.2 \
    && rm -rf /var/lib/apt/lists/*
# Hadoop's login code fails for a uid that has no passwd entry (the pod runs as 10001).
RUN echo "refinement:x:10001:10001::/tmp:/usr/sbin/nologin" >> /etc/passwd \
    && echo "refinement:x:10001:" >> /etc/group
COPY --from=jre /opt/java/openjdk /opt/java/openjdk
WORKDIR /app
COPY --from=build /app/.venv /app/.venv
# Deleted: the Hive metastore stack (derby, libthrift, zookeeper, jline: no Hive session is built)
# and every jar of netty 4.2.7 (the HTTP/3, QUIC and DNS ones are not replaced; the rest, and
# snappy and jackson 2.21.2, come back below as patch releases). netty-tcnative stays as shipped.
# connect-repl/ holds the Spark Connect shell client (ammonite and a shaded netty 4.2.7): a
# subdirectory is not on the classpath of the driver, so the job never loads it.
WORKDIR /app/.venv/lib/python3.13/site-packages/pyspark/jars
RUN rm -rf connect-repl \
    && rm -f derby-*.jar derbyshared-*.jar derbytools-*.jar libthrift-*.jar \
        zookeeper-*.jar zookeeper-jute-*.jar jline-*.jar \
        netty-*-4.2.7.Final*.jar snappy-java-1.1.10.8.jar jackson-*-2.21.2.jar
COPY --from=jars /jars/ ./
WORKDIR /app
COPY project.toml /app/project.toml
USER 10001:10001
CMD ["python", "-m", "refinement_processor"]
