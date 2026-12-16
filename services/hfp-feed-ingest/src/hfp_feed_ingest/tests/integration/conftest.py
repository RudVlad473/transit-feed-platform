"""Real dependencies for the integration tests, and the service running against them.

Kafka and the Schema Registry are the containers of `transit_testing.containers`; Flipt and the
patched Mosquitto are started here, and the service is `python -m hfp_feed_ingest` as a subprocess.
Nothing here builds an image, and nothing runs unless a test asks for a fixture, so the unit run
needs no Docker. Every test in this folder is marked as an integration test here, so no module sets
the mark.
"""

import json
import os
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
from testcontainers.core.container import DockerContainer
from testcontainers.core.network import Network
from testcontainers.core.wait_strategies import HttpWaitStrategy, LogMessageWaitStrategy

from hfp_feed_ingest.tests.hsl_example import REPO_ROOT
from transit_testing.containers import (
    TIMEOUT_SECONDS,
    container_network,
    create_topic,
    free_port,
    kafka_bootstrap,
    reaper,
    registry_url,
)
from transit_testing.integration_marker import mark_integration

# The shared fixtures pytest is to find in this folder.
__all__ = ["container_network", "kafka_bootstrap", "reaper", "registry_url"]

SOURCE_ROOTS = (
    REPO_ROOT / "services" / "hfp-feed-ingest" / "src",
    REPO_ROOT / "shared" / "event-log" / "python" / "src",
    REPO_ROOT / "shared" / "observability" / "python" / "src",
)


def pytest_collection_modifyitems(items: list[pytest.Item]) -> None:
    mark_integration(items, Path(__file__).parent)


@pytest.fixture(scope="session")
def local_images() -> tuple[str, ...]:
    return ("mosquitto:dev",)


@pytest.fixture(scope="module")
def vehicle_position_topic(kafka_bootstrap: str) -> str:
    return create_topic(kafka_bootstrap, "hfp.vehicle-position.v1")


@pytest.fixture(scope="module")
def dlq_topic(kafka_bootstrap: str) -> str:
    return create_topic(kafka_bootstrap, "hfp.dlq.v1")


@pytest.fixture(scope="module")
def stop_event_topic(kafka_bootstrap: str) -> str:
    return create_topic(kafka_bootstrap, "hfp.stop-event.v1")


@pytest.fixture(scope="module")
def topics(vehicle_position_topic: str, dlq_topic: str, stop_event_topic: str) -> None:
    """The topics the registry is started after, one partition each as in the event-log record."""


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
        "PYTHONPATH": os.pathsep.join(str(root) for root in SOURCE_ROOTS),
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
