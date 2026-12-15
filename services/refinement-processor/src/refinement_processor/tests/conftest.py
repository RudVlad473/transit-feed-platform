"""Real dependencies for the integration tests, and the built image running against them.

Kafka and the Schema Registry are containers these fixtures start and remove, the same two images
the ingest's tests use (fixtures are not importable across services); the processor is the image
`refinement-processor:dev`, started on their network. The history store, SeaweedFS, is started for
the modules that ask for it. Nothing here builds an image, and nothing runs unless a test asks for
a fixture, so the unit run needs no Docker.
"""

import contextlib
import itertools
import json
import socket
import subprocess
import sys
import time
import urllib.error
import urllib.request
from collections.abc import Callable, Collection, Iterator, Sequence
from datetime import UTC, datetime, timedelta
from pathlib import Path
from typing import NamedTuple, NoReturn

import pytest
from confluent_kafka import (
    OFFSET_BEGINNING,
    Consumer,
    KafkaException,
    Message,
    Producer,
    TopicCollection,
    TopicPartition,
)
from confluent_kafka.admin import AdminClient
from confluent_kafka.cimpl import NewTopic
from confluent_kafka.schema_registry import Schema, SchemaRegistryClient
from confluent_kafka.schema_registry.avro import AvroDeserializer, AvroSerializer
from confluent_kafka.serialization import MessageField, SerializationContext
from testcontainers.core.config import testcontainers_config
from testcontainers.core.container import DockerContainer, Reaper
from testcontainers.core.docker_client import DockerClient
from testcontainers.core.labels import LABEL_SESSION_ID, SESSION_ID
from testcontainers.core.network import Network
from testcontainers.core.wait_strategies import HttpWaitStrategy, LogMessageWaitStrategy

from refinement_processor.tests.container_status import ContainerStatus
from refinement_processor.tests.topic import Topic

# Overrides the library's default with the approved Ryuk, which the Java tests also run.
RYUK_IMAGE = (
    "testcontainers/ryuk:0.14.0"
    "@sha256:7c1a8a9a47c780ed0f983770a662f80deb115d95cce3e2daa3d12115b8cd28f0"
)
KAFKA_ALIAS_ADDRESS = "kafka:19092"
REGISTRY_ALIAS_URL = "http://schema-registry:8081"
TIMEOUT_SECONDS = 60
REPO_ROOT = Path(__file__).resolve().parents[5]
EVENT_LOG = REPO_ROOT / "contracts" / "event-log.json"
# The pod's limit in the spike that sized the processor (SPIKE-06 in docs/spikes/).
PROCESSOR_MEMORY_LIMIT = "2g"
# The port the image serves /healthz/* and /metrics on (its default HEALTH_PORT).
HEALTH_PORT = 8080
# The arguments of deploy/base/seaweedfs/deployment.yaml.
SEAWEEDFS_ARGUMENTS = (
    "server -dir=/data -filer -s3 -s3.port.iceberg=8181 -s3.port.lance=0 -ip=127.0.0.1 "
    "-ip.bind=127.0.0.1 -s3.ip.bind=0.0.0.0 -master.volumeSizeLimitMB=1024 -volume.max=0"
)
HISTORY_STORE_KEYS = {
    "AWS_ACCESS_KEY_ID": "history-test-key",
    "AWS_SECRET_ACCESS_KEY": "history-test-secret",
}
# What a processor with a history needs, and what the reader of its tables is given too.
HISTORY_ENVIRONMENT = {
    "KAFKA_BOOTSTRAP_SERVERS": KAFKA_ALIAS_ADDRESS,
    "SCHEMA_REGISTRY_URL": REGISTRY_ALIAS_URL,
    "CATALOG_URI": "http://seaweedfs:8181",
    "S3_ENDPOINT": "http://seaweedfs:8333",
    **HISTORY_STORE_KEYS,
    "ARCHIVE_TRIGGER_INTERVAL": "5 seconds",
}
# Where the image keeps the archive queries' checkpoints (its default ARCHIVE_CHECKPOINT_DIR).
ARCHIVE_CHECKPOINT_DIR = "/var/lib/refinement-processor/archive"
# The script that prints a table's rows. .dockerignore keeps tests/ out of the image, so it is
# handed to the image's Python on standard input.
HISTORY_READER = Path(__file__).with_name("history_rows.py")
# The script that gives tables more snapshots, handed over the same way.
HISTORY_SNAPSHOTS = Path(__file__).with_name("history_snapshots.py")


def _free_port() -> int:
    with socket.socket() as probe:
        probe.bind(("", 0))
        return int(probe.getsockname()[1])


def _require_processor_image() -> None:
    # Without this check Docker would try to pull "refinement-processor:dev" from Docker Hub.
    found = subprocess.run(
        ["docker", "image", "inspect", "refinement-processor:dev"],  # noqa: S607  # on PATH
        capture_output=True,
        check=False,
    )
    if found.returncode != 0:
        pytest.fail(
            "no image refinement-processor:dev; build it from the repository root with "
            "`fish scripts/cluster/deploy/build_images.fish refinement-processor`",
            pytrace=False,
        )


def register_with_ryuk() -> socket.socket:
    """Start Ryuk and make sure it holds this session's label; closing the socket lets it reap.

    testcontainers 4.15.0 connects to Ryuk as soon as its container runs. Docker's port proxy
    accepts that connection before Ryuk listens and then resets it, so the filter is lost without
    an error and a killed run leaves its containers behind (observed with Ryuk 0.14.0). Hence a
    connection of our own, which counts only once Ryuk answers ACK.
    """
    testcontainers_config.ryuk_image = RYUK_IMAGE
    Reaper.get_instance()
    docker = DockerClient()
    ryuk = docker.client.containers.get(f"testcontainers-ryuk-{SESSION_ID}")
    address = (docker.host(), int(docker.port(ryuk.id, 8080)))
    deadline = time.monotonic() + TIMEOUT_SECONDS
    while time.monotonic() < deadline:
        connection = None
        try:
            connection = socket.create_connection(address, timeout=2)
            connection.sendall(f"label={LABEL_SESSION_ID}={SESSION_ID}\n".encode())
            if connection.makefile("rb").readline() == b"ACK\n":
                return connection
        except OSError:
            pass
        if connection is not None:
            connection.close()
        time.sleep(0.2)
    pytest.fail("Ryuk did not acknowledge the session's label", pytrace=False)


@pytest.fixture(scope="session")
def reaper() -> Iterator[None]:
    with register_with_ryuk():
        yield


@pytest.fixture(scope="module")
def container_network(reaper: None) -> Iterator[Network]:
    _require_processor_image()
    with Network() as network:
        yield network


@pytest.fixture(scope="module")
def kafka_bootstrap(container_network: Network) -> Iterator[str]:
    """The address the host reaches Kafka at; containers use KAFKA_ALIAS_ADDRESS."""
    # Fixed before the start, because Kafka advertises the port its host clients must use.
    host_port = _free_port()
    kafka = (
        DockerContainer(
            "apache/kafka:4.3.2"
            "@sha256:852a0d49fc4e656b022e7f23785411802c9a088c78a7c5e39f33969de9c227a7"
        )
        .with_network(container_network)
        .with_network_aliases("kafka")
        .with_bind_ports(9092, host_port)
        .with_envs(
            KAFKA_NODE_ID="1",
            KAFKA_PROCESS_ROLES="broker,controller",
            KAFKA_LISTENERS="INTERNAL://:19092,HOST://:9092,CONTROLLER://:9093",
            KAFKA_ADVERTISED_LISTENERS=(
                f"INTERNAL://{KAFKA_ALIAS_ADDRESS},HOST://localhost:{host_port}"
            ),
            KAFKA_LISTENER_SECURITY_PROTOCOL_MAP=(
                "INTERNAL:PLAINTEXT,HOST:PLAINTEXT,CONTROLLER:PLAINTEXT"
            ),
            KAFKA_INTER_BROKER_LISTENER_NAME="INTERNAL",
            KAFKA_CONTROLLER_LISTENER_NAMES="CONTROLLER",
            KAFKA_CONTROLLER_QUORUM_VOTERS="1@localhost:9093",
            KAFKA_OFFSETS_TOPIC_REPLICATION_FACTOR="1",
            KAFKA_HEAP_OPTS="-Xms256m -Xmx512m",
        )
        .waiting_for(LogMessageWaitStrategy("Kafka Server started"))
    )
    with kafka:
        yield f"localhost:{host_port}"


@pytest.fixture(scope="module")
def topics(kafka_bootstrap: str) -> None:
    """The topics of `Topic`, one partition each as in the event-log record."""
    admin = AdminClient({"bootstrap.servers": kafka_bootstrap})
    created = admin.create_topics(
        [NewTopic(topic, num_partitions=1, replication_factor=1) for topic in Topic]
    )
    for future in created.values():
        future.result(timeout=TIMEOUT_SECONDS)


@pytest.fixture(scope="module")
def registry_url(container_network: Network, kafka_bootstrap: str, topics: None) -> Iterator[str]:
    """A Schema Registry holding the subjects, registered by the command the cluster start runs."""
    registry = (
        DockerContainer(
            "confluentinc/cp-schema-registry:8.4.1"
            "@sha256:fbc6b579ae0df2a978871653f868f6a6c398ebb305e53745a7b36dd13b8adc87"
        )
        .with_network(container_network)
        .with_network_aliases("schema-registry")
        .with_exposed_ports(8081)
        .with_envs(
            SCHEMA_REGISTRY_KAFKASTORE_BOOTSTRAP_SERVERS=KAFKA_ALIAS_ADDRESS,
            SCHEMA_REGISTRY_HOST_NAME="schema-registry",
            SCHEMA_REGISTRY_LISTENERS="http://0.0.0.0:8081",
            # The _schemas topic defaults to replication factor 3, impossible on one broker.
            SCHEMA_REGISTRY_KAFKASTORE_TOPIC_REPLICATION_FACTOR="1",
            SCHEMA_REGISTRY_HEAP_OPTS="-Xms128m -Xmx256m",
        )
        .waiting_for(HttpWaitStrategy(8081, "/subjects").for_status_code(200))
    )
    with registry:
        url = f"http://{registry.get_container_host_ip()}:{registry.get_exposed_port(8081)}"
        subprocess.run(  # noqa: S603  # this interpreter and a script of this repository
            [
                sys.executable,
                str(REPO_ROOT / "scripts" / "cluster" / "deploy" / "schema_registry.py"),
                "register-all",
                "--registry-url",
                url,
                "--event-log",
                str(EVENT_LOG),
                "--repo-root",
                str(REPO_ROOT),
            ],
            check=True,
            timeout=TIMEOUT_SECONDS,
        )
        yield url


@pytest.fixture(scope="module")
def processor(container_network: Network, registry_url: str) -> Iterator[DockerContainer]:
    """The built image, running, with its health and metrics port published on the host."""
    container = (
        DockerContainer("refinement-processor:dev")
        .with_network(container_network)
        .with_exposed_ports(HEALTH_PORT)
        .with_envs(
            KAFKA_BOOTSTRAP_SERVERS=KAFKA_ALIAS_ADDRESS,
            SCHEMA_REGISTRY_URL=REGISTRY_ALIAS_URL,
        )
        .with_kwargs(mem_limit=PROCESSOR_MEMORY_LIMIT)
    )
    with container:
        yield container


def history_processor(
    container_network: Network, archive_checkpoints: Path | None = None
) -> DockerContainer:
    """The built image with the history catalog set, not yet started.

    With `archive_checkpoints`, that host directory holds the archive queries' checkpoints, so a
    test can read and change them while the processor is stopped.
    """
    container = (
        DockerContainer("refinement-processor:dev")
        .with_network(container_network)
        .with_exposed_ports(HEALTH_PORT)
        .with_envs(**HISTORY_ENVIRONMENT)
        .with_kwargs(mem_limit=PROCESSOR_MEMORY_LIMIT)
    )
    if archive_checkpoints is not None:
        container = container.with_volume_mapping(
            str(archive_checkpoints), ARCHIVE_CHECKPOINT_DIR, "rw"
        )
    return container


def topic_id_in(kafka_bootstrap: str, topic: Topic) -> str:
    admin = AdminClient({"bootstrap.servers": kafka_bootstrap})
    described = admin.describe_topics(TopicCollection([topic]))[topic]
    return str(described.result(timeout=TIMEOUT_SECONDS).topic_id)


def recreate_topic(kafka_bootstrap: str, topic: Topic) -> str:
    """Delete the topic and create it again, as a Kafka wipe leaves it; answers the new id."""
    admin = AdminClient({"bootstrap.servers": kafka_bootstrap})
    old = topic_id_in(kafka_bootstrap, topic)
    admin.delete_topics([topic])[topic].result(timeout=TIMEOUT_SECONDS)
    deadline = time.monotonic() + TIMEOUT_SECONDS
    while time.monotonic() < deadline:
        # Refused while the deletion is under way, and when a client's request created it first.
        with contextlib.suppress(KafkaException):
            new = NewTopic(topic, num_partitions=1, replication_factor=1)
            admin.create_topics([new])[topic].result(timeout=TIMEOUT_SECONDS)
        with contextlib.suppress(KafkaException):
            current = topic_id_in(kafka_bootstrap, topic)
            if current != old:
                return current
        time.sleep(0.2)
    pytest.fail(f"{topic} was not created again", pytrace=False)


def fetch_logged_events(container: DockerContainer, event: str) -> list[dict[str, str]]:
    """The processor's own log lines of this event, among whatever else its output holds."""
    output = container.get_wrapped_container().logs().decode("utf-8", errors="replace")
    return parse_logged_events(output, event)


def parse_logged_events(output: str, event: str) -> list[dict[str, str]]:
    """The log lines of this event in the output of a process, among whatever else it holds."""
    logged = []
    for line in output.splitlines():
        if line.startswith('{"event": '):
            fields = json.loads(line)
            if fields["event"] == event:
                logged.append(fields)
    return logged


@pytest.fixture(scope="module")
def history_store(container_network: Network) -> Iterator[DockerContainer]:
    """SeaweedFS as the cluster runs it, holding the table bucket `history`."""
    store = (
        # The image of deploy/base/seaweedfs/deployment.yaml.
        DockerContainer(
            "chrislusf/seaweedfs:4.57"
            "@sha256:ac75168c58bd25cb9a01ae7e41647373c53a20894ed5696f3aa2d17f12a29e6f"
        )
        .with_network(container_network)
        .with_network_aliases("seaweedfs")
        .with_exposed_ports(8181)
        .with_envs(**HISTORY_STORE_KEYS)
        .with_command(SEAWEEDFS_ARGUMENTS)
        # An unsigned request to the catalog is refused, so a 403 says it is serving.
        .waiting_for(HttpWaitStrategy(8181, "/v1/config").for_status_code(403))
    )
    with store:
        _create_history_bucket(store.get_wrapped_container().id)
        yield store


def _create_history_bucket(container_id: str) -> None:
    # `weed server` creates no table bucket (SeaweedFS 4.57).
    command = ["docker", "exec", "-i", container_id, "weed", "shell", "-master=127.0.0.1:9333"]
    listed = ""
    for operation in ("-create -name history", "-list"):
        listed = subprocess.run(  # noqa: S603  # a fixed command in the container started above
            command,
            input=f"s3tables.bucket {operation} -account 000000000000\n",
            capture_output=True,
            text=True,
            check=True,
            timeout=TIMEOUT_SECONDS,
        ).stdout
    assert "Name: history" in listed, listed


REPORT_TIMEOUT_SECONDS = 30
# Long enough for a trigger and then a container and a JVM of the reader's own.
ARCHIVE_TIMEOUT_SECONDS = 120
# Starting the JVM and the first batch take a while on a loaded host.
STARTUP_TIMEOUT_SECONDS = 240
# The upkeep pod's limit, and a run of it on a loaded host.
UPKEEP_MEMORY_LIMIT = "1536m"
UPKEEP_TIMEOUT_SECONDS = 300
# 101 commits to each of two tables took 92.9 s on 2026-12-15, so about three times that.
SNAPSHOTS_TIMEOUT_SECONDS = 300
T0 = datetime(2026, 12, 1, 10, 0, 0, tzinfo=UTC)
OPERATOR = "0055"

Record = dict[str, object]
Headers = list[tuple[str, str | bytes | None]]


def raw_report(
    vehicle: str,
    seconds: int,
    *,
    latitude: float | None = 60.17,
    longitude: float | None = 24.94,
    ingest_seconds: int | None = None,
    **fields: object,
) -> Record:
    """A raw VehiclePosition. Event time is T0 plus `seconds`, Ingest time one second later."""
    event = T0 + timedelta(seconds=seconds)
    ingest = T0 + timedelta(seconds=seconds + 1 if ingest_seconds is None else ingest_seconds)
    record: Record = {
        "operator_id": OPERATOR,
        "vehicle_number": vehicle,
        "operating_contractor_id": None,
        "mode": "bus",
        "route_id": None,
        "designation": None,
        "direction": None,
        "headsign": None,
        "operating_day": None,
        "start_time": None,
        "stop_id": None,
        "event_time": event,
        "ingest_time": ingest,
        "latitude": latitude,
        "longitude": longitude,
        "heading_degrees": None,
        "speed_ms": None,
        "delay_seconds": None,
    }
    record.update(fields)
    return record


RAW_SCHEMA = (REPO_ROOT / "schemas" / "VehiclePosition.avsc").read_text(encoding="utf-8")


def frames(registry_url: str, schema: str, vehicle: str, count: int) -> list[bytes]:
    """`count` reports of `vehicle`, framed with the id `schema` itself is registered under."""
    serialize = AvroSerializer(
        SchemaRegistryClient({"url": registry_url}), schema, conf={"auto.register.schemas": False}
    )
    context = SerializationContext(Topic.RAW, MessageField.VALUE)
    framed = [serialize(raw_report(vehicle, seconds), context) for seconds in range(count)]
    return [value for value in framed if value is not None]


def key_of(vehicle: str) -> bytes:
    return f"{OPERATOR}/{vehicle}".encode()


class HistoryReadError(Exception):
    """The reader could not print the table; the message ends its error output."""


class UpkeepError(Exception):
    """The upkeep exited with an error; the message ends its error output."""


class Platform:
    """The two ends of the running processor: the raw topic it reads and the Clean one it writes."""

    def __init__(
        self,
        producer: Producer,
        consumer: Consumer,
        serialize: AvroSerializer,
        deserialize: AvroDeserializer,
        container: DockerContainer,
    ) -> None:
        self._producer = producer
        self._consumer = consumer
        self._serialize = serialize
        self._deserialize = deserialize
        self._container = container
        self._records: list[tuple[bytes, Record]] = []
        self._markers = itertools.count(1)
        self._running = False

    def frame(self, report: Record) -> bytes:
        framed = self._serialize(report, SerializationContext(Topic.RAW, MessageField.VALUE))
        assert framed is not None
        return framed

    def send(
        self,
        key: bytes | None,
        value: bytes | None,
        *,
        topic: Topic = Topic.RAW,
        headers: Headers | None = None,
    ) -> int:
        """Publish bytes as they are, so a test can send a copy or something that is no frame.

        The answer is the offset Kafka gave the record.
        """
        self._ensure_running()
        return self._produce(key, value, topic=topic, headers=headers)

    def publish(self, vehicle: str, report: Record, *, headers: Headers | None = None) -> int:
        return self.send(key_of(vehicle), self.frame(report), headers=headers)

    def publish_frames(
        self,
        values: Collection[bytes],
        *,
        topic: Topic = Topic.RAW,
        timestamps_ms: Sequence[int] | None = None,
    ) -> list[int]:
        """Publish values whether or not a processor is reading; answers their offsets.

        No marker Vehicle goes first, so the topic holds these records and nothing else of them.
        With `timestamps_ms`, one for each value, the topic's own record time is that: a CreateTime
        topic keeps it, and the archive's append time follows it.
        """
        assert timestamps_ms is None or len(timestamps_ms) == len(values)
        delivered: list[int] = []

        def on_delivery(error: object, message: Message) -> None:
            offset = message.offset()
            assert error is None and offset is not None, error
            delivered.append(offset)

        for position, value in enumerate(values):
            # 0 is the client's own "no timestamp": the record gets the time it is sent at.
            stamp = 0 if timestamps_ms is None else timestamps_ms[position]
            self._producer.produce(
                topic, key=b"published", value=value, on_delivery=on_delivery, timestamp=stamp
            )
        self._producer.flush(REPORT_TIMEOUT_SECONDS)
        assert len(delivered) == len(values)
        return delivered

    def _image_command(self, *, interactive: bool, memory: str | None = None) -> list[str]:
        """`docker run` of the processor's image on the network of the running processor.

        It carries the processor's environment, so a container of it reaches the catalog and the
        store the same way. Ryuk removes the container with the session's others if this process
        dies.
        """
        wrapped = self._container.get_wrapped_container()
        wrapped.reload()
        [network] = wrapped.attrs["NetworkSettings"]["Networks"]
        command = ["docker", "run", "--rm", "--pull=never", "--network", network]
        command += ["-i"] if interactive else []
        command += [] if memory is None else ["--memory", memory]
        command += ["--label", f"{LABEL_SESSION_ID}={SESSION_ID}"]
        for name, value in HISTORY_ENVIRONMENT.items():
            command += ["--env", f"{name}={value}"]
        return [*command, "refinement-processor:dev"]

    def history_rows(self, table: str) -> list[Record]:
        """The table's rows, read by the image's Spark in a container of its own."""
        command = [*self._image_command(interactive=True), "python", "-", table]
        read = subprocess.run(  # noqa: S603  # a fixed command and a script of this repository
            command,
            input=HISTORY_READER.read_text(encoding="utf-8"),
            capture_output=True,
            text=True,
            check=False,
            timeout=ARCHIVE_TIMEOUT_SECONDS,
        )
        if read.returncode != 0:
            raise HistoryReadError(read.stderr[-3000:])
        return [json.loads(line) for line in read.stdout.splitlines() if line.startswith("{")]

    def create_snapshots(self, tables: Sequence[str], count: int) -> None:
        """Gives each table `count` more snapshots, in a container of the image."""
        command = [*self._image_command(interactive=True), "python", "-", str(count), *tables]
        created = subprocess.run(  # noqa: S603  # a fixed command and a script of this repository
            command,
            input=HISTORY_SNAPSHOTS.read_text(encoding="utf-8"),
            capture_output=True,
            text=True,
            check=False,
            timeout=SNAPSHOTS_TIMEOUT_SECONDS,
        )
        if created.returncode != 0:
            raise HistoryReadError(created.stderr[-3000:])

    def run_upkeep(self, run_date: str) -> str:
        """The history upkeep for `run_date` (YYYY-MM-DD), in a container of the image.

        The memory is the upkeep pod's limit (docs/spikes/SPIKE-05-iceberg-seams.md, Decisions).
        The answer is the run's standard output, where its log lines are.
        """
        command = [
            *self._image_command(interactive=False, memory=UPKEEP_MEMORY_LIMIT),
            *["python", "-m", "refinement_processor.upkeep", "--date", run_date],
        ]
        done = subprocess.run(  # noqa: S603  # a fixed command with a date of the test's own
            command, capture_output=True, text=True, check=False, timeout=UPKEEP_TIMEOUT_SECONDS
        )
        if done.returncode != 0:
            raise UpkeepError(done.stderr[-3000:])
        return done.stdout

    def archived(
        self,
        table: str,
        offsets: Collection[int],
        *,
        topic_id: str | None = None,
        seconds: float = ARCHIVE_TIMEOUT_SECONDS,
    ) -> list[Record]:
        """The table's rows at these offsets, in offset order, once all of them are there.

        `topic_id` keeps to one topic's rows: a topic created again starts its offsets at 0.
        """
        deadline = time.monotonic() + seconds
        while True:
            failure = ""
            try:
                rows = self.history_rows(table)
            except HistoryReadError as error:
                rows, failure = [], str(error)
            found = sorted(
                (
                    row
                    for row in rows
                    if row["kafka_offset"] in offsets and topic_id in (None, row["kafka_topic_id"])
                ),
                key=lambda row: int(str(row["kafka_offset"])),
            )
            if {row["kafka_offset"] for row in found} == set(offsets):
                return found
            if time.monotonic() > deadline or self._stopped():
                self._fail(
                    f"{len(found)} of {len(offsets)} offsets reached {table}: of "
                    f"{min(offsets)} to {max(offsets)}; the reader said: {failure}"
                )

    def recorded_without_a_key(self) -> list[Record]:
        return [value for seen, value in self._records if seen is None]

    def _produce(
        self,
        key: bytes | None,
        value: bytes | None,
        *,
        topic: Topic = Topic.RAW,
        headers: Headers | None = None,
    ) -> int:
        delivered: list[int] = []

        def on_delivery(error: object, message: Message) -> None:
            offset = message.offset()
            assert error is None and offset is not None, error
            delivered.append(offset)

        self._producer.produce(
            topic, key=key, value=value, headers=headers, on_delivery=on_delivery
        )
        self._producer.flush(REPORT_TIMEOUT_SECONDS)
        [offset] = delivered
        return offset

    def recorded(self, vehicle: str, until: datetime) -> list[Record]:
        """Every Clean record of the Vehicle, once one with Event time `until` has come out."""
        self._ensure_running()
        key = key_of(vehicle)
        self._wait_for(
            lambda: self._has(key, until), REPORT_TIMEOUT_SECONDS, f"the report at {until}"
        )
        return [value for seen, value in self._records if seen == key]

    def restart_processor(self) -> None:
        """Stop and start the same container, so its checkpoint is still on disk."""
        self._container.get_wrapped_container().restart(timeout=60)
        self._running = False
        self._ensure_running()

    def kill_processor(self) -> None:
        """Kill the container with SIGKILL and start it again, so no query gets to stop.

        No marker Vehicle is published: the topic keeps only the records a test published.
        """
        wrapped = self._container.get_wrapped_container()
        wrapped.kill(signal="SIGKILL")
        # A start before the container has stopped changes nothing and leaves it dying.
        wrapped.wait(timeout=60)
        wrapped.start()

    def _ensure_running(self) -> None:
        """Publish reports of a marker Vehicle until one of them comes out the other end.

        The query starts from the newest offsets, so reports published before it has planned its
        first batch are never read; one that comes out shows it is reading.
        """
        if self._running:
            return
        marker = next(self._markers)
        vehicle = f"marker{marker}"
        key = key_of(vehicle)
        deadline = time.monotonic() + STARTUP_TIMEOUT_SECONDS
        sent = 0
        while not any(seen == key for seen, _ in self._records):
            if time.monotonic() > deadline or self._stopped():
                self._fail("no report of the marker Vehicle came out")
            sent += 1
            # Moving on every turn, so no marker is a repeat of the one before it.
            marker_report = raw_report(vehicle, 10 * sent, latitude=60.0 + sent / 10_000)
            self._produce(key, self.frame(marker_report))
            self._read_for(2.0)
        self._running = True

    def _stopped(self) -> bool:
        self._container.get_wrapped_container().reload()
        return str(self._container.get_wrapped_container().status) != ContainerStatus.RUNNING

    def _has(self, key: bytes, event_time: datetime) -> bool:
        return any(
            seen == key and value["event_time"] == event_time for seen, value in self._records
        )

    def _wait_for(self, done: Callable[[], bool], seconds: float, what: str) -> None:
        deadline = time.monotonic() + seconds
        while not done():
            if time.monotonic() > deadline or self._stopped():
                self._fail(f"{what} did not come out")
            self._read_once(0.2)

    def _read_for(self, seconds: float) -> None:
        deadline = time.monotonic() + seconds
        while time.monotonic() < deadline:
            self._read_once(0.2)

    def _read_once(self, timeout: float) -> None:
        message = self._consumer.poll(timeout)
        if message is None:
            return
        assert message.error() is None, message.error()
        raw_key = message.key()
        assert isinstance(raw_key, bytes)
        value = self._deserialize(
            message.value(), SerializationContext(Topic.CLEAN, MessageField.VALUE)
        )
        assert isinstance(value, dict)
        self._records.append((raw_key, value))

    def _fail(self, what: str) -> NoReturn:
        wrapped = self._container.get_wrapped_container()
        wrapped.reload()
        output = wrapped.logs(tail=60).decode("utf-8", errors="replace")
        seen = [(key.decode(), value["event_time"]) for key, value in self._records]
        pytest.fail(
            f"{what} (processor container status {wrapped.status}); records read from the Clean "
            f"topic: {seen}; the processor's last output:\n{output}",
            pytrace=False,
        )


@pytest.fixture(scope="module")
def platform(
    processor: DockerContainer, kafka_bootstrap: str, registry_url: str
) -> Iterator[Platform]:
    with run_platform(processor, kafka_bootstrap, registry_url) as ends:
        yield ends


@contextlib.contextmanager
def run_platform(
    processor: DockerContainer, kafka_bootstrap: str, registry_url: str
) -> Iterator[Platform]:
    """The two ends of `processor`, the Clean topic read from its beginning."""
    registry = SchemaRegistryClient({"url": registry_url})
    raw_schema = (REPO_ROOT / "schemas" / "VehiclePosition.avsc").read_text(encoding="utf-8")
    producer = Producer({"bootstrap.servers": kafka_bootstrap, "partitioner": "murmur2_random"})
    consumer = Consumer(
        {
            "bootstrap.servers": kafka_bootstrap,
            "group.id": "processor-integration-test",
            "enable.auto.commit": False,
        }
    )
    consumer.assign([TopicPartition(Topic.CLEAN, 0, OFFSET_BEGINNING)])
    try:
        yield Platform(
            producer,
            consumer,
            AvroSerializer(
                registry,
                raw_schema,
                conf={"auto.register.schemas": False, "use.latest.version": True},
            ),
            AvroDeserializer(registry),
            processor,
        )
    finally:
        consumer.close()


@contextlib.contextmanager
def running_processor(
    container_network: Network,
    kafka_bootstrap: str,
    registry_url: str,
    archive_checkpoints: Path | None = None,
) -> Iterator[tuple[DockerContainer, Platform]]:
    """A processor with a history, started on raw and Clean topics created again."""
    recreate_topic(kafka_bootstrap, Topic.RAW)
    recreate_topic(kafka_bootstrap, Topic.CLEAN)
    with (
        history_processor(container_network, archive_checkpoints) as processor,
        run_platform(processor, kafka_bootstrap, registry_url) as ends,
    ):
        yield processor, ends


def with_added_field(schema_file: str, name: str) -> Schema:
    """The schema of `schema_file` with one more optional field, `name`."""
    schema = json.loads((REPO_ROOT / "schemas" / schema_file).read_text(encoding="utf-8"))
    schema["fields"].append({"name": name, "type": ["null", "string"], "default": None})
    return Schema(json.dumps(schema), "AVRO")


class HttpAnswer(NamedTuple):
    """What the port answered; status 0 is no answer at all (not listening, or reset)."""

    status: int
    body: str
    content_type: str


def get_from_processor(container: DockerContainer, path: str) -> HttpAnswer:
    """One GET of the processor's health and metrics port; a 503 is an answer, not an error."""
    address = f"{container.get_container_host_ip()}:{container.get_exposed_port(HEALTH_PORT)}"
    try:
        # A literal http URL of the container the test started.
        with urllib.request.urlopen(f"http://{address}{path}", timeout=5) as response:
            return HttpAnswer(
                response.status, response.read().decode(), response.headers["Content-Type"]
            )
    except urllib.error.HTTPError as error:
        return HttpAnswer(error.code, error.read().decode(), error.headers["Content-Type"])
    except OSError:
        return HttpAnswer(0, "", "")


def wait_until_ready(container: DockerContainer) -> None:
    """Poll /healthz/ready until it answers 200 or the startup time is up; the caller asserts."""
    deadline = time.monotonic() + STARTUP_TIMEOUT_SECONDS
    while get_from_processor(container, "/healthz/ready").status != 200:
        if time.monotonic() > deadline:
            return
        time.sleep(1)


# Where the processor's checkpoint directory is mounted in the container `run_as_processor` starts.
MOUNTED = "/archive"
PROCESSOR_UID = "10001:10001"


@pytest.fixture
def checkpoints(tmp_path: Path) -> Iterator[Path]:
    """An empty directory for the archive checkpoints, gone when the case is over."""
    directory = tmp_path / "archive"
    directory.mkdir()
    # The processor's uid is not the test's, and has to write into it.
    directory.chmod(0o777)
    try:
        yield directory
    finally:
        # What the processor wrote belongs to its uid, which the test's user cannot remove.
        run_as_processor(directory, f"find {MOUNTED} -mindepth 1 -delete")
        directory.rmdir()


def run_as_processor(checkpoints: Path, script: str) -> str:
    """Run `script` as the processor's uid, with `checkpoints` mounted at MOUNTED; its output."""
    command = ["docker", "run", "--rm", "--pull=never", "--user", PROCESSOR_UID]
    # Ryuk removes the container with the session's others if this process dies.
    command += ["--label", f"{LABEL_SESSION_ID}={SESSION_ID}"]
    command += ["--volume", f"{checkpoints}:{MOUNTED}", "--entrypoint", "sh"]
    command += ["refinement-processor:dev", "-c", script]
    done = subprocess.run(  # noqa: S603  # a fixed command and a script of this module
        command, capture_output=True, text=True, check=True, timeout=TIMEOUT_SECONDS
    )
    return done.stdout.strip()


def remove_newest_commit(checkpoints: Path) -> int:
    """Remove the commit file of the positions query's newest batch; answers the batch's number.

    Without it the processor finds the batch planned and not committed, and runs it again.
    """
    commits = f"{MOUNTED}/positions/*/commits"
    newest = run_as_processor(checkpoints, f"ls {commits} | grep -E '^[0-9]+$' | sort -n | tail -1")
    # `rm` without -f fails for a file that is not there, so no removal is never taken for one.
    run_as_processor(checkpoints, f"rm {commits}/{newest} && rm -f {commits}/.{newest}.crc")
    return int(newest)
