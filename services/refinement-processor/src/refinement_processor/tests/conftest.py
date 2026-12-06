"""Real dependencies for the integration tests, and the built image running against them.

Kafka and the Schema Registry are containers these fixtures start and remove, the same two images
the ingest's tests use (fixtures are not importable across services); the processor is the image
`refinement-processor:dev`, started on their network. Nothing here builds an image, and nothing runs
unless a test asks for a fixture, so the unit run needs no Docker.
"""

import socket
import subprocess
import sys
import time
from collections.abc import Iterator
from pathlib import Path

import pytest
from confluent_kafka.admin import AdminClient
from confluent_kafka.cimpl import NewTopic
from testcontainers.core.config import testcontainers_config
from testcontainers.core.container import DockerContainer, Reaper
from testcontainers.core.docker_client import DockerClient
from testcontainers.core.labels import LABEL_SESSION_ID, SESSION_ID
from testcontainers.core.network import Network
from testcontainers.core.wait_strategies import HttpWaitStrategy, LogMessageWaitStrategy

# The library's default is ryuk 0.8.1; 0.14.0 is the approved one, which the Java tests also run.
RYUK_IMAGE = (
    "testcontainers/ryuk:0.14.0"
    "@sha256:7c1a8a9a47c780ed0f983770a662f80deb115d95cce3e2daa3d12115b8cd28f0"
)
KAFKA_ALIAS_ADDRESS = "kafka:19092"
REGISTRY_ALIAS_URL = "http://schema-registry:8081"
TIMEOUT_SECONDS = 60
REPO_ROOT = Path(__file__).resolve().parents[5]
EVENT_LOG = REPO_ROOT / "contracts" / "event-log.json"
RAW_TOPIC = "hfp.vehicle-position.v1"
CLEAN_TOPIC = "hfp.vehicle-position.clean.v1"
# The pod's limit in the spike that sized the processor (SPIKE-06 in docs/spikes/).
PROCESSOR_MEMORY_LIMIT = "2g"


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
    """The raw and the Clean topic, one partition each as in the event-log record."""
    admin = AdminClient({"bootstrap.servers": kafka_bootstrap})
    created = admin.create_topics(
        [
            NewTopic(topic, num_partitions=1, replication_factor=1)
            for topic in (RAW_TOPIC, CLEAN_TOPIC)
        ]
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
                str(REPO_ROOT / "scripts" / "cluster" / "deploy" / "manage_schema_registry.py"),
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
    """The built image, running; it has no health endpoint yet, so the tests wait on output."""
    container = (
        DockerContainer("refinement-processor:dev")
        .with_network(container_network)
        .with_envs(
            KAFKA_BOOTSTRAP_SERVERS=KAFKA_ALIAS_ADDRESS,
            SCHEMA_REGISTRY_URL=REGISTRY_ALIAS_URL,
        )
        .with_kwargs(mem_limit=PROCESSOR_MEMORY_LIMIT)
    )
    with container:
        yield container
