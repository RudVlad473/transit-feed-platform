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
# its SHA-256 through `ADD --checksum` (BuildKit), taken from Maven Central and checked against
# Central's .sha1; a URL's file arrives as mode 600, hence --chmod=644 for the pod's uid 10001.
# The shaded jars inside spark-core and the Hadoop client cannot be swapped; their findings are
# accepted in .trivyignore.yaml.

FROM eclipse-temurin:21-jre-jammy@sha256:a8bff88f760e87e0c8844f8461f807c203fd5e8f78c951c843024647e965eaf5 AS jre

FROM python:3.13.18-slim-bookworm@sha256:f0fa218d5b06f9b9235024fa061cde2cb141f726de52134471053d2d9b5324a3 AS jars
# Approved by the user on 2026-12-06: Spark connectors 4.1.3, kafka-clients 3.9.2, commons-pool2
# 2.12.1, scala-parallel-collections 1.2.0, xz 1.10, snappy-java 1.1.10.9, jackson 2.21.7 and
# netty 4.2.17.Final. Approved by the user on 2026-12-06 as well: guava 33.7.2-jre in place of
# 33.4.8-jre and lz4-java (group at.yawk.lz4, the maintained fork) in place of org.lz4:lz4-java
# 1.8.0. lz4-java first went in at 1.8.1 and moved to 1.11.4 on 2026-12-06 (1.8.1 carries
# CVE-2025-66566 and CVE-2026-106451), adopted under the same-artifact bump rule: same group and
# name, same registry, a release over 7 days old (Central's Last-Modified 2026-09-25), hash-pinned
# and scanned clean.
ADD --checksum=sha256:cb31ffd9c8f5527dba061db8af671d295562092e4f3f5ff42fc249fab8a8fde6 --chmod=644 https://repo1.maven.org/maven2/org/apache/spark/spark-sql-kafka-0-10_2.13/4.1.3/spark-sql-kafka-0-10_2.13-4.1.3.jar /jars/
ADD --checksum=sha256:83f848dae53cfe511d61d81026c1b08321390b778684552f3ddaa44c02a77b9c --chmod=644 https://repo1.maven.org/maven2/org/apache/spark/spark-avro_2.13/4.1.3/spark-avro_2.13-4.1.3.jar /jars/
ADD --checksum=sha256:0535a111d7d11b2859c0a0548d5c8d172c6925f9b8d041d0f0dd38ddc5a3497c --chmod=644 https://repo1.maven.org/maven2/org/apache/spark/spark-token-provider-kafka-0-10_2.13/4.1.3/spark-token-provider-kafka-0-10_2.13-4.1.3.jar /jars/
ADD --checksum=sha256:014b4ef36884478a932641818b080c36a8f8e2e92dc771e800c9d2694f4f83d8 --chmod=644 https://repo1.maven.org/maven2/org/apache/kafka/kafka-clients/3.9.2/kafka-clients-3.9.2.jar /jars/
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
ADD --checksum=sha256:def0629c9e99f0d896e810d94252e5eb0227e3dd660a5ec8b7b4bbf3a8b25d41 --chmod=644 https://repo1.maven.org/maven2/io/netty/netty-transport-native-epoll/4.2.17.Final/netty-transport-native-epoll-4.2.17.Final-linux-aarch_64.jar /jars/
ADD --checksum=sha256:4864d7aa6a0491363e9e73714da73c129713c9c160900a06b3e32db2502ffe6f --chmod=644 https://repo1.maven.org/maven2/io/netty/netty-transport-native-io_uring/4.2.17.Final/netty-transport-native-io_uring-4.2.17.Final-linux-aarch_64.jar /jars/
ADD --checksum=sha256:d896153ba0a751aeab292baad489afcb3eaf8efbe249b43873728b253fb9e9e3 --chmod=644 https://repo1.maven.org/maven2/io/netty/netty-transport-native-epoll/4.2.17.Final/netty-transport-native-epoll-4.2.17.Final-linux-riscv64.jar /jars/
ADD --checksum=sha256:b15521a35ad20a743158c5896c56f987ec4cc016a4cc375d28e52946474a4db4 --chmod=644 https://repo1.maven.org/maven2/io/netty/netty-transport-native-io_uring/4.2.17.Final/netty-transport-native-io_uring-4.2.17.Final-linux-riscv64.jar /jars/
ADD --checksum=sha256:c295b1d7f46e3c7375c93fa4c8abcc3944398c5e4eb53e31587cbbf0bf559d4f --chmod=644 https://repo1.maven.org/maven2/io/netty/netty-transport-native-epoll/4.2.17.Final/netty-transport-native-epoll-4.2.17.Final-linux-x86_64.jar /jars/
ADD --checksum=sha256:94ea8dc7e00949949a1432f18cbf020388f35c8e1e2b6be77490ca557672f2f3 --chmod=644 https://repo1.maven.org/maven2/io/netty/netty-transport-native-io_uring/4.2.17.Final/netty-transport-native-io_uring-4.2.17.Final-linux-x86_64.jar /jars/
ADD --checksum=sha256:b76ed41a8cb2d074a1a5596d0d8fe0fcdf96389b198b42e0d361ba9dc2466a24 --chmod=644 https://repo1.maven.org/maven2/io/netty/netty-transport-native-kqueue/4.2.17.Final/netty-transport-native-kqueue-4.2.17.Final-osx-aarch_64.jar /jars/
ADD --checksum=sha256:de98c8c8aecb90160921abc52ee64acaac64947e359daa7121b895fc3d3b15ab --chmod=644 https://repo1.maven.org/maven2/io/netty/netty-transport-native-kqueue/4.2.17.Final/netty-transport-native-kqueue-4.2.17.Final-osx-x86_64.jar /jars/
ADD --checksum=sha256:8c5623b98f32d5f7e1287ff61ed50e08ab7b11381e991fff89327faabba42261 --chmod=644 https://repo1.maven.org/maven2/com/fasterxml/jackson/core/jackson-core/2.21.7/jackson-core-2.21.7.jar /jars/
ADD --checksum=sha256:1290c2795e93e8a6861a6c4d9ff0d844d32f5ea178362cb2721edf5561e828b1 --chmod=644 https://repo1.maven.org/maven2/com/fasterxml/jackson/core/jackson-databind/2.21.7/jackson-databind-2.21.7.jar /jars/
ADD --checksum=sha256:df2b3e6a194181dc067b7211d750926b4ae9e4f3c892a0005b8219a9b59be681 --chmod=644 https://repo1.maven.org/maven2/com/fasterxml/jackson/dataformat/jackson-dataformat-yaml/2.21.7/jackson-dataformat-yaml-2.21.7.jar /jars/
ADD --checksum=sha256:5989b937f0aa5b6407e7a061077c9bfcac0590dc0a32e54b2fac6a3e2d49e812 --chmod=644 https://repo1.maven.org/maven2/com/fasterxml/jackson/datatype/jackson-datatype-jsr310/2.21.7/jackson-datatype-jsr310-2.21.7.jar /jars/
ADD --checksum=sha256:f2963e4f184b581957f15086997800a6cd8eb865234d28274c3b814c911b9629 --chmod=644 https://repo1.maven.org/maven2/com/fasterxml/jackson/module/jackson-module-scala_2.13/2.21.7/jackson-module-scala_2.13-2.21.7.jar /jars/
ADD --checksum=sha256:b530942257fb935f8b2cfaa5f8eb5bd59c555fd8e8d01b8ce98912e077ea606c --chmod=644 https://repo1.maven.org/maven2/com/google/guava/guava/33.7.2-jre/guava-33.7.2-jre.jar /jars/
ADD --checksum=sha256:58c8e0b813960d2a248e050c353baea73139b48a2ffc55382d42c69707e17325 --chmod=644 https://repo1.maven.org/maven2/at/yawk/lz4/lz4-java/1.11.4/lz4-java-1.11.4.jar /jars/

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
# guava 33.4.8-jre and lz4-java 1.8.0 are replaced by the two newer jars of the jars stage.
# connect-repl/ holds the Spark Connect shell client (ammonite and a shaded netty 4.2.7): a
# subdirectory is not on the classpath of the driver, so the job never loads it.
WORKDIR /app/.venv/lib/python3.13/site-packages/pyspark/jars
RUN rm -rf connect-repl \
    && rm -f derby-*.jar derbyshared-*.jar derbytools-*.jar libthrift-*.jar \
        zookeeper-*.jar zookeeper-jute-*.jar jline-*.jar \
        netty-*-4.2.7.Final*.jar snappy-java-1.1.10.8.jar jackson-*-2.21.2.jar \
        guava-33.4.8-jre.jar lz4-java-1.8.0.jar
COPY --from=jars /jars/ ./
WORKDIR /app
COPY project.toml /app/project.toml
USER 10001:10001
CMD ["python", "-m", "refinement_processor"]
