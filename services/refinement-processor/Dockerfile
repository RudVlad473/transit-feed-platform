# Image of the refinement-processor.
#
# The build context is the repository root:
#   docker build -f services/refinement-processor/Dockerfile -t refinement-processor:dev .
# Every base carries tag and digest (scripts/checks/check_image_digests.py), the same ones as the
# other Dockerfiles use, so no image beyond theirs is pulled. The uv image and the runtime image
# must hold the same Python at /usr/local/bin, so the virtual environment copied between them keeps
# working.
#
# The pyspark wheel ships many more jars than a Kafka-to-Kafka job loads.
# The jars it never loads are deleted, jars with a patched release are replaced by it, and the
# connectors pyspark does not contain are added. Every download is held by its SHA-256 through
# `ADD --checksum` (BuildKit), taken from Maven Central and checked against Central's .sha1; a
# URL's file arrives as mode 600, hence --chmod=644 for the pod's uid.
# The shaded jars inside spark-core and the Hadoop client cannot be swapped; their findings are
# accepted in shared/configs/supply-chain/.trivyignore.yaml.

FROM eclipse-temurin:21-jre-jammy@sha256:a8bff88f760e87e0c8844f8461f807c203fd5e8f78c951c843024647e965eaf5 AS jre

FROM python:3.13.18-slim-bookworm@sha256:f0fa218d5b06f9b9235024fa061cde2cb141f726de52134471053d2d9b5324a3 AS jars
# The jars added below, approved by the user on 2026-12-06.
# at.yawk.lz4:lz4-java is the maintained fork of org.lz4:lz4-java.
# kafka-clients is a major version above the connector's, for CVE-2026-111108 and CVE-2026-111115.
# Leave spark.sql.streaming.kafka.useDeprecatedOffsetFetching off: the connector then calls
# Consumer.poll(long), which 4.x lacks (read from the jars on 2026-12-25, no test re-checks it).
ADD --checksum=sha256:94f9514f64b319aa31c3b2061bf2fb75700f82e14845fda71337a13696855710 --chmod=644 https://repo1.maven.org/maven2/org/apache/spark/spark-sql-kafka-0-10_2.13/4.1.4/spark-sql-kafka-0-10_2.13-4.1.4.jar /jars/
ADD --checksum=sha256:696c36bed6eee622e411b6889d7a849f12332761685c3d2947ec7bd4f756cf8f --chmod=644 https://repo1.maven.org/maven2/org/apache/spark/spark-avro_2.13/4.1.4/spark-avro_2.13-4.1.4.jar /jars/
ADD --checksum=sha256:b641257bf720279865206a9cd8d69691c8004bc18e653829c6e1aa1d748c6716 --chmod=644 https://repo1.maven.org/maven2/org/apache/spark/spark-token-provider-kafka-0-10_2.13/4.1.4/spark-token-provider-kafka-0-10_2.13-4.1.4.jar /jars/
ADD --checksum=sha256:edaf0818414a61a98d1d2e58d6966be8c9f780cef6ded2ffbab10dd841b2bfb8 --chmod=644 https://repo1.maven.org/maven2/org/apache/kafka/kafka-clients/4.3.2/kafka-clients-4.3.2.jar /jars/
ADD --checksum=sha256:5273c8bc8c0dca2211175c0d27efbd7228efae99689aac001a8e1ef8e872e9ef --chmod=644 https://repo1.maven.org/maven2/org/apache/commons/commons-pool2/2.12.1/commons-pool2-2.12.1.jar /jars/
ADD --checksum=sha256:4eae6e68cf44e9f709970355590ae981883edf6484608d747376a56cbb285432 --chmod=644 https://repo1.maven.org/maven2/org/scala-lang/modules/scala-parallel-collections_2.13/1.2.0/scala-parallel-collections_2.13-1.2.0.jar /jars/
ADD --checksum=sha256:95c63c1a55b22dd6453890a419cc1a640f790bbf7d8ae82db1e30aefefb08888 --chmod=644 https://repo1.maven.org/maven2/org/tukaani/xz/1.10/xz-1.10.jar /jars/
ADD --checksum=sha256:35228628442e4b9797681c7cbd3b26594f6da3379159dbd0cb07094ed3aece0d --chmod=644 https://repo1.maven.org/maven2/org/xerial/snappy/snappy-java/1.1.10.9/snappy-java-1.1.10.9.jar /jars/
ADD --checksum=sha256:fd66659c35601336df8c3586bfc504549bbedce29755dac6572287f9443c4237 --chmod=644 https://repo1.maven.org/maven2/io/netty/netty-all/4.2.17.Final/netty-all-4.2.17.Final.jar /jars/
ADD --checksum=sha256:0d249178ec0204b35a6ad3e5ac8a6c2ecb3eb496c6cdae40b8eca4fa3cb6a0c7 --chmod=644 https://repo1.maven.org/maven2/io/netty/netty-buffer/4.2.17.Final/netty-buffer-4.2.17.Final.jar /jars/
ADD --checksum=sha256:ac76f972446a2f72818441f746d0e73c58519a4687bf680d2b687d7dc5e28e2e --chmod=644 https://repo1.maven.org/maven2/io/netty/netty-codec/4.2.17.Final/netty-codec-4.2.17.Final.jar /jars/
ADD --checksum=sha256:3b92bc3b7d231fa6f4889b2b9281cae6b634428b8121fb1b9b5fccba1543d352 --chmod=644 https://repo1.maven.org/maven2/io/netty/netty-codec-base/4.2.17.Final/netty-codec-base-4.2.17.Final.jar /jars/
ADD --checksum=sha256:425b287a1f36986a5c8edd76379a49decdf99d284f3454f3fa607a073bfb2c18 --chmod=644 https://repo1.maven.org/maven2/io/netty/netty-codec-compression/4.2.17.Final/netty-codec-compression-4.2.17.Final.jar /jars/
ADD --checksum=sha256:a5bde91ac82ab90579df6559c0bd7ea6ae37460e3f18116ab4122194283b3669 --chmod=644 https://repo1.maven.org/maven2/io/netty/netty-codec-http/4.2.17.Final/netty-codec-http-4.2.17.Final.jar /jars/
ADD --checksum=sha256:450af97424cf58d2d72ad4d476d9e290f2fdf69fa181c289a6e6dd176bb86a7b --chmod=644 https://repo1.maven.org/maven2/io/netty/netty-codec-http2/4.2.17.Final/netty-codec-http2-4.2.17.Final.jar /jars/
ADD --checksum=sha256:ee5ffed638da6b7e2b4567559bd5f78b18f635cdaa4f3b6d23aa27ccf6cb57c2 --chmod=644 https://repo1.maven.org/maven2/io/netty/netty-codec-marshalling/4.2.17.Final/netty-codec-marshalling-4.2.17.Final.jar /jars/
ADD --checksum=sha256:44b2fcc4bc1d6c01edafe6ae6c8a7de7c3c5bad59697a93b6b879a45a78a5387 --chmod=644 https://repo1.maven.org/maven2/io/netty/netty-codec-protobuf/4.2.17.Final/netty-codec-protobuf-4.2.17.Final.jar /jars/
ADD --checksum=sha256:6b5760cc512cee1f7515e25010892471f3995045f84cd6c1d1b6e6cee534733c --chmod=644 https://repo1.maven.org/maven2/io/netty/netty-codec-socks/4.2.17.Final/netty-codec-socks-4.2.17.Final.jar /jars/
ADD --checksum=sha256:502aae2a6680e9bca3558a3fa098f06dc4d87340b8b714e925a6d690871c092a --chmod=644 https://repo1.maven.org/maven2/io/netty/netty-common/4.2.17.Final/netty-common-4.2.17.Final.jar /jars/
ADD --checksum=sha256:4df11c7520b556c5e2c84b939182699d48fcbb09e97a6bb5e1c0b6835227d126 --chmod=644 https://repo1.maven.org/maven2/io/netty/netty-handler/4.2.17.Final/netty-handler-4.2.17.Final.jar /jars/
ADD --checksum=sha256:94089bea6ba6f3248725f2bf233aa2bc70ac1547c21b9bdfc7548f710a845aa0 --chmod=644 https://repo1.maven.org/maven2/io/netty/netty-handler-proxy/4.2.17.Final/netty-handler-proxy-4.2.17.Final.jar /jars/
ADD --checksum=sha256:7a4b599b9c0c29a505d3b7311f142df883fb27d0f67495a7cbaf533b0e456623 --chmod=644 https://repo1.maven.org/maven2/io/netty/netty-resolver/4.2.17.Final/netty-resolver-4.2.17.Final.jar /jars/
ADD --checksum=sha256:d2409ce3a735cbab4188d0ea5d82abed823a6a07a8389f49af4a9e1243a562bc --chmod=644 https://repo1.maven.org/maven2/io/netty/netty-transport/4.2.17.Final/netty-transport-4.2.17.Final.jar /jars/
ADD --checksum=sha256:4e21d8a2e3429d9de967a716d58119f57585786bd2f7213bf5b27770425269de --chmod=644 https://repo1.maven.org/maven2/io/netty/netty-transport-classes-epoll/4.2.17.Final/netty-transport-classes-epoll-4.2.17.Final.jar /jars/
ADD --checksum=sha256:c6dafc0fd8514b816b9ba724a031c21de6b0fe3215773feb38b6b0bff15a9f34 --chmod=644 https://repo1.maven.org/maven2/io/netty/netty-transport-classes-io_uring/4.2.17.Final/netty-transport-classes-io_uring-4.2.17.Final.jar /jars/
ADD --checksum=sha256:f0b2dd4757a22345b0b28e2856dc7ee44e5dea256cc520ddc27e4dce4ea9efb3 --chmod=644 https://repo1.maven.org/maven2/io/netty/netty-transport-classes-kqueue/4.2.17.Final/netty-transport-classes-kqueue-4.2.17.Final.jar /jars/
ADD --checksum=sha256:e01aa467b9104de54a57c08c290f70b22e53ec97cf5583c87c112170ef5832cc --chmod=644 https://repo1.maven.org/maven2/io/netty/netty-transport-native-unix-common/4.2.17.Final/netty-transport-native-unix-common-4.2.17.Final.jar /jars/
# The image is x86_64 only (user decision 2026-12-06): netty's native jars for aarch64, riscv64
# and macOS are not added, since this host and the cluster never load them.
ADD --checksum=sha256:c295b1d7f46e3c7375c93fa4c8abcc3944398c5e4eb53e31587cbbf0bf559d4f --chmod=644 https://repo1.maven.org/maven2/io/netty/netty-transport-native-epoll/4.2.17.Final/netty-transport-native-epoll-4.2.17.Final-linux-x86_64.jar /jars/
ADD --checksum=sha256:94ea8dc7e00949949a1432f18cbf020388f35c8e1e2b6be77490ca557672f2f3 --chmod=644 https://repo1.maven.org/maven2/io/netty/netty-transport-native-io_uring/4.2.17.Final/netty-transport-native-io_uring-4.2.17.Final-linux-x86_64.jar /jars/
ADD --checksum=sha256:8c5623b98f32d5f7e1287ff61ed50e08ab7b11381e991fff89327faabba42261 --chmod=644 https://repo1.maven.org/maven2/com/fasterxml/jackson/core/jackson-core/2.21.7/jackson-core-2.21.7.jar /jars/
ADD --checksum=sha256:1290c2795e93e8a6861a6c4d9ff0d844d32f5ea178362cb2721edf5561e828b1 --chmod=644 https://repo1.maven.org/maven2/com/fasterxml/jackson/core/jackson-databind/2.21.7/jackson-databind-2.21.7.jar /jars/
ADD --checksum=sha256:df2b3e6a194181dc067b7211d750926b4ae9e4f3c892a0005b8219a9b59be681 --chmod=644 https://repo1.maven.org/maven2/com/fasterxml/jackson/dataformat/jackson-dataformat-yaml/2.21.7/jackson-dataformat-yaml-2.21.7.jar /jars/
ADD --checksum=sha256:5989b937f0aa5b6407e7a061077c9bfcac0590dc0a32e54b2fac6a3e2d49e812 --chmod=644 https://repo1.maven.org/maven2/com/fasterxml/jackson/datatype/jackson-datatype-jsr310/2.21.7/jackson-datatype-jsr310-2.21.7.jar /jars/
ADD --checksum=sha256:f2963e4f184b581957f15086997800a6cd8eb865234d28274c3b814c911b9629 --chmod=644 https://repo1.maven.org/maven2/com/fasterxml/jackson/module/jackson-module-scala_2.13/2.21.7/jackson-module-scala_2.13-2.21.7.jar /jars/
ADD --checksum=sha256:b530942257fb935f8b2cfaa5f8eb5bd59c555fd8e8d01b8ce98912e077ea606c --chmod=644 https://repo1.maven.org/maven2/com/google/guava/guava/33.7.2-jre/guava-33.7.2-jre.jar /jars/
ADD --checksum=sha256:58c8e0b813960d2a248e050c353baea73139b48a2ffc55382d42c69707e17325 --chmod=644 https://repo1.maven.org/maven2/at/yawk/lz4/lz4-java/1.11.4/lz4-java-1.11.4.jar /jars/
# The Iceberg runtime and its AWS bundle, approved by the user on 2026-12-12.
# tests/unit/test_iceberg_pins.py holds them to the pyspark pin.
ADD --checksum=sha256:3123c3798af642dd537230923548e013ef41cc28b6626e5225808cf5670a0f82 --chmod=644 https://repo1.maven.org/maven2/org/apache/iceberg/iceberg-spark-runtime-4.1_2.13/1.12.0/iceberg-spark-runtime-4.1_2.13-1.12.0.jar /jars/
ADD --checksum=sha256:dd7e49ffa4ac9b215bed846581991259e3aec9bb2fa08d6cec029c46cd66d957 --chmod=644 https://repo1.maven.org/maven2/org/apache/iceberg/iceberg-aws-bundle/1.12.0/iceberg-aws-bundle-1.12.0.jar /jars/

FROM python:3.13.18-slim-bookworm@sha256:f0fa218d5b06f9b9235024fa061cde2cb141f726de52134471053d2d9b5324a3 AS duckdb-extensions
# The history reader's DuckDB v1.5.6 extensions (D-21, D-22), approved by the user on 2026-12-21 at
# plan 06-01 Task 2 with these checksums. The reader loads them from this folder and downloads none at
# run time. They move with the duckdb pin of pyproject.toml: DuckDB looks under its own version.
ADD --checksum=sha256:ba5fe5d85de029f9398e9747baa912adfc335740b345f57cdc8d8069a7dfc499 --chmod=644 https://extensions.duckdb.org/v1.5.6/linux_amd64/avro.duckdb_extension.gz /download/
ADD --checksum=sha256:19e6906934a845487c96f9c94beee250c71e32bb9be260eb27ad96939a1df5f0 --chmod=644 https://extensions.duckdb.org/v1.5.6/linux_amd64/httpfs.duckdb_extension.gz /download/
ADD --checksum=sha256:ed140567c919269f2a175fed5f0455c707d7af6489459d46f32ae9e4362f0076 --chmod=644 https://extensions.duckdb.org/v1.5.6/linux_amd64/iceberg.duckdb_extension.gz /download/
RUN mkdir -p /extensions/v1.5.6/linux_amd64 \
    && for name in avro httpfs iceberg; do \
        gunzip -c "/download/$name.duckdb_extension.gz" > "/extensions/v1.5.6/linux_amd64/$name.duckdb_extension" \
            || exit 1; \
    done

FROM ghcr.io/astral-sh/uv:python3.13-bookworm-slim@sha256:531f855bda2c73cd6ef67d56b733b357cea384185b3022bd09f05e002cd144ca AS build

ENV UV_LINK_MODE=copy UV_PYTHON_DOWNLOADS=0
WORKDIR /app
COPY pyproject.toml uv.lock ./
# uv reads every workspace member's pyproject.toml, so the other members' are copied too.
COPY services/hfp-feed-ingest/pyproject.toml services/hfp-feed-ingest/pyproject.toml
COPY services/refinement-processor/pyproject.toml services/refinement-processor/pyproject.toml
COPY shared/libs/container-fixtures/python/pyproject.toml shared/libs/container-fixtures/python/pyproject.toml
COPY shared/libs/event-log/python/pyproject.toml shared/libs/event-log/python/pyproject.toml
COPY shared/libs/observability/python/pyproject.toml shared/libs/observability/python/pyproject.toml
# uv's cache stays in the builder between builds, so a changed lock rebuilds only what changed
# (pyspark's sdist build alone took minutes); uv.lock still decides every version and hash.
RUN --mount=type=cache,target=/root/.cache/uv uv sync --frozen --no-dev --package refinement-processor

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
# Debian security fixes the pinned base image does not hold yet. login and passwd (CVE-2026-150246)
# were adopted before the 7-day age, user decision 2026-12-17.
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
# Hadoop's login code fails for a uid that has no passwd entry (the pod runs as 10001).
RUN echo "refinement:x:10001:10001::/tmp:/usr/sbin/nologin" >> /etc/passwd \
    && echo "refinement:x:10001:" >> /etc/group
COPY --from=jre /opt/java/openjdk /opt/java/openjdk
WORKDIR /app
COPY --from=build /app/.venv /app/.venv
# Delete the jars the job never loads and those the jars stage replaces.
# No Hive session is built, so the metastore stack goes. netty's HTTP/3, QUIC and DNS jars are not
# replaced; netty-tcnative stays as shipped. connect-repl/ is a subdirectory, which is not on the
# driver's classpath.
WORKDIR /app/.venv/lib/python3.13/site-packages/pyspark/jars
RUN rm -rf connect-repl \
    && rm -f derby-*.jar derbyshared-*.jar derbytools-*.jar libthrift-*.jar \
        zookeeper-*.jar zookeeper-jute-*.jar jline-*.jar \
        netty-*-4.2.7.Final*.jar snappy-java-1.1.10.8.jar jackson-*-2.21.2.jar \
        guava-33.4.8-jre.jar lz4-java-1.8.0.jar
COPY --from=jars /jars/ ./
# Readable by the pod's uid; DUCKDB.extension_directory of settings.py.
COPY --from=duckdb-extensions /extensions /app/duckdb-extensions
WORKDIR /app
COPY project.toml /app/project.toml
COPY services/refinement-processor/src/refinement_processor /app/refinement_processor
COPY shared/libs/event-log/python/src/event_log_client /app/event_log_client
COPY shared/libs/observability/python/src/service_observability /app/service_observability
# The checkpoint directory. The pod mounts a volume over it; a container started without one (the
# integration tests) writes into the image, so the directory has to belong to the pod's uid.
RUN mkdir -p /var/lib/refinement-processor \
    && chown 10001:10001 /var/lib/refinement-processor
# The JVM is started from this variable before any session setting is read. The driver's memory is
# the one SPIKE-06 passed on (docs/spikes/SPIKE-06-pyspark-live-cleaning.md). Avro's fast reader is
# off because Avro never frees one and Spark builds one per task, which fills the heap (AVRO-4253).
ENV PYSPARK_SUBMIT_ARGS="--driver-memory 640m --driver-java-options -Dorg.apache.avro.fastread=false pyspark-shell"
USER 10001:10001
CMD ["python", "-m", "refinement_processor"]
