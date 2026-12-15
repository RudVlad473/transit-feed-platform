"""Real dependencies for the integration tests, and the service running against them.

Kafka, the Schema Registry, Flipt and the patched Mosquitto are containers these fixtures start and
remove; the service is `python -m hfp_feed_ingest` as a subprocess. Nothing here builds an image,
and nothing runs unless a test asks for a fixture, so the unit run needs no Docker.
"""

import json
import socket
import subprocess
import sys
import time
import urllib.error
import urllib.request
from collections.abc import Iterator
from contextlib import contextmanager
from http import HTTPStatus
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

from hfp_feed_ingest.tests.hsl_example import REPO_ROOT

# The library's default is ryuk 0.8.1; 0.14.0 is the approved one, which the Java tests also run.
RYUK_IMAGE = (
    "testcontainers/ryuk:0.14.0"
    "@sha256:7c1a8a9a47c780ed0f983770a662f80deb115d95cce3e2daa3d12115b8cd28f0"
)
KAFKA_ALIAS_ADDRESS = "kafka:19092"
TIMEOUT_SECONDS = 60
EVENT_LOG = REPO_ROOT / "contracts" / "event-log.json"
SERVICE_SOURCE = REPO_ROOT / "services" / "hfp-feed-ingest" / "src"


def free_port() -> int:
    with socket.socket() as probe:
        probe.bind(("", 0))
        return int(probe.getsockname()[1])


def _require_broker_image() -> None:
    # Without this check Docker would try to pull "mosquitto:dev" from Docker Hub.
    found = subprocess.run(
        ["docker", "image", "inspect", "mosquitto:dev"],  # noqa: S607  # docker is found on PATH
        capture_output=True,
        check=False,
    )
    if found.returncode != 0:
        pytest.fail(
            "no image mosquitto:dev; build it from the repository root with "
            "`fish scripts/cluster/deploy/build_images.fish mosquitto`",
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
    _require_broker_image()
    with Network() as network:
        yield network


@pytest.fixture(scope="module")
def kafka_bootstrap(container_network: Network) -> Iterator[str]:
    """The address the host reaches Kafka at; containers use KAFKA_ALIAS_ADDRESS."""
    # Fixed before the start, because Kafka advertises the port its host clients must use.
    host_port = free_port()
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


def _create_topic(kafka_bootstrap: str, topic: str) -> str:
    """A topic of the event-log record."""
    admin = AdminClient({"bootstrap.servers": kafka_bootstrap})
    created = admin.create_topics([NewTopic(topic, num_partitions=1, replication_factor=1)])
    created[topic].result(timeout=TIMEOUT_SECONDS)
    return topic


@pytest.fixture(scope="module")
def vehicle_position_topic(kafka_bootstrap: str) -> str:
    return _create_topic(kafka_bootstrap, "hfp.vehicle-position.v1")


@pytest.fixture(scope="module")
def dlq_topic(kafka_bootstrap: str) -> str:
    return _create_topic(kafka_bootstrap, "hfp.dlq.v1")


@pytest.fixture(scope="module")
def stop_event_topic(kafka_bootstrap: str) -> str:
    return _create_topic(kafka_bootstrap, "hfp.stop-event.v1")


@pytest.fixture(scope="module")
def registry_url(
    container_network: Network, kafka_bootstrap: str, vehicle_position_topic: str
) -> Iterator[str]:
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


@contextmanager
def running_broker(network: Network) -> Iterator[tuple[str, int]]:
    mosquitto = (
        DockerContainer("mosquitto:dev")
        .with_network(network)
        .with_exposed_ports(1883)
        .with_command(["mosquitto", "-c", "/mosquitto-no-auth.conf"])
        .waiting_for(LogMessageWaitStrategy(r"mosquitto version .* running"))
    )
    with mosquitto:
        yield mosquitto.get_container_host_ip(), int(mosquitto.get_exposed_port(1883))


@pytest.fixture(scope="module")
def mqtt_address(container_network: Network) -> Iterator[tuple[str, int]]:
    with running_broker(container_network) as address:
        yield address


FLIPT_CONFIG_PATH = "/etc/flipt/config.yml"
FLIPT_CONFIG = b"""\
storage:
  default:
    backend:
      type: local
      path: /var/opt/flipt/flags
    branch: main
meta:
  telemetry_enabled: false
  check_for_updates: false
"""
FLAG_RESOURCES_PATH = "/api/v2/environments/default/namespaces/default/resources"


class FlagServiceDriver:
    """A test's way into a running Flipt: the flag `live-feed`, set and removed by its API."""

    def __init__(self, container: DockerContainer) -> None:
        self._container = container
        self.url = f"http://{container.get_container_host_ip()}:{container.get_exposed_port(8080)}"

    def apply_flag(self, *, enabled: bool) -> None:
        """Create the boolean flag, or set it where it exists already."""
        resource = {
            "key": "live-feed",
            "payload": {
                "@type": "flipt.core.Flag",
                "key": "live-feed",
                "name": "live-feed",
                "type": "BOOLEAN_FLAG_TYPE",
                "enabled": enabled,
            },
        }
        try:
            self._send("POST", FLAG_RESOURCES_PATH, resource)
        except urllib.error.HTTPError as error:
            if error.code != HTTPStatus.CONFLICT:
                raise
            self._send("PUT", FLAG_RESOURCES_PATH, resource)

    def remove_flag(self) -> None:
        self._send("DELETE", f"{FLAG_RESOURCES_PATH}/flipt.core.Flag/live-feed")

    def stop(self) -> None:
        self._container.get_wrapped_container().stop()

    def _send(self, method: str, path: str, body: object = None) -> None:
        request = urllib.request.Request(  # noqa: S310  # an http URL of this class's container
            f"{self.url}{path}",
            data=None if body is None else json.dumps(body).encode(),
            headers={"Content-Type": "application/json"},
            method=method,
        )
        with urllib.request.urlopen(request, timeout=TIMEOUT_SECONDS):  # noqa: S310  # an http URL of this class's container
            pass


@contextmanager
def running_flag_service() -> Iterator[FlagServiceDriver]:
    """A Flipt of its own, holding no flag yet; a caller outside a fixture needs `reaper`."""
    flipt = (
        DockerContainer(
            "docker.flipt.io/flipt/flipt:v2.14.2"
            "@sha256:121830e237c3a0d2b875f73905944d6ff301fdd7881c5abdec5f24f5549537e8"
        )
        .with_exposed_ports(8080)
        .with_copy_into_container(FLIPT_CONFIG, FLIPT_CONFIG_PATH)
        .with_command(["/flipt", "server", "--config", FLIPT_CONFIG_PATH])
        .waiting_for(HttpWaitStrategy(8080, "/health").for_status_code(200))
    )
    with flipt:
        yield FlagServiceDriver(flipt)


@pytest.fixture(scope="module")
def flag_service(reaper: None) -> Iterator[FlagServiceDriver]:
    with running_flag_service() as service:
        yield service


@pytest.fixture(scope="module")
def ingest_output(tmp_path_factory: pytest.TempPathFactory) -> Path:
    """The file holding what the running service writes to standard output and error."""
    return tmp_path_factory.mktemp("ingest") / "output.log"


def _is_ready(health_port: int) -> bool:
    try:
        with urllib.request.urlopen(f"http://127.0.0.1:{health_port}/healthz/ready", timeout=1):
            return True
    except (urllib.error.URLError, ConnectionError, TimeoutError):
        return False


def _wait_until_ready(process: subprocess.Popen[bytes], health_port: int, output: Path) -> None:
    deadline = time.monotonic() + TIMEOUT_SECONDS
    while time.monotonic() < deadline and process.poll() is None:
        if _is_ready(health_port):
            return
        time.sleep(0.2)
    pytest.fail(
        f"the service was not ready (exit code {process.poll()}); its output:\n"
        f"{output.read_text(encoding='utf-8')}",
        pytrace=False,
    )


@contextmanager
def running_ingest(
    variables: dict[str, str], health_port: int, output: Path
) -> Iterator[subprocess.Popen[bytes]]:
    """The service as a process, ready, writing its output to `output`."""
    # Only these variables: a setting exported in the developer's shell must not reach the service.
    environment = {
        "PYTHONPATH": str(SERVICE_SOURCE),
        "PYTHONUNBUFFERED": "1",
        "HEALTH_PORT": str(health_port),
        **variables,
    }
    with output.open("wb") as sink:
        process = subprocess.Popen(
            [sys.executable, "-m", "hfp_feed_ingest"],
            # The default SCHEMA_PATH is relative to the repository root.
            cwd=REPO_ROOT,
            env=environment,
            stdout=sink,
            stderr=subprocess.STDOUT,
        )
        try:
            _wait_until_ready(process, health_port, output)
            yield process
        finally:
            process.terminate()
            try:
                process.wait(timeout=TIMEOUT_SECONDS)
            except subprocess.TimeoutExpired:
                process.kill()
                process.wait()


@pytest.fixture(scope="module")
def health_port() -> int:
    """Where the running service answers its health paths and `/metrics`."""
    return free_port()


@pytest.fixture(scope="module")
def ingest_service(
    kafka_bootstrap: str,
    registry_url: str,
    mqtt_address: tuple[str, int],
    ingest_output: Path,
    dlq_topic: str,
    stop_event_topic: str,
    health_port: int,
) -> Iterator[subprocess.Popen[bytes]]:
    mqtt_host, mqtt_port = mqtt_address
    variables = {
        "KAFKA_BOOTSTRAP_SERVERS": kafka_bootstrap,
        "SCHEMA_REGISTRY_URL": registry_url,
        "MQTT_HOST": mqtt_host,
        "MQTT_PORT": str(mqtt_port),
    }
    with running_ingest(variables, health_port, ingest_output) as process:
        yield process
