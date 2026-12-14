"""The built image while its history store is unreachable: the live path goes on and stays healthy,
and the archive catches up once the store answers, without a restart of the process.

Each case starts a processor of its own on topics created again, and the fixtures and the
`Platform` helper are in conftest.py.
"""

import time
from collections.abc import Iterator
from datetime import timedelta

import pytest
from testcontainers.core.container import DockerContainer
from testcontainers.core.network import Network

from refinement_processor.tests.conftest import (
    T0,
    fetch_logged_events,
    get_from_processor,
    raw_report,
    running_processor,
    topic_id_in,
)
from refinement_processor.tests.topic import Topic

# Over the default limit: the longer case took 146 s (2026-12-14), and each may wait
# CATCH_UP_TIMEOUT_SECONDS for the archive.
pytestmark = [pytest.mark.integration, pytest.mark.enable_socket, pytest.mark.timeout(900)]

POSITIONS = "lake.history.positions"
# Past the longest wait between two starts of an archive query, and a trigger after it.
CATCH_UP_TIMEOUT_SECONDS = 360


@pytest.fixture
def store(history_store: DockerContainer) -> Iterator[DockerContainer]:
    """The history store, running again when the case is over."""
    try:
        yield history_store
    finally:
        history_store.get_wrapped_container().start()


def health_of(processor: DockerContainer) -> tuple[int, int]:
    """What the liveness and the readiness probe are answered."""
    return (
        get_from_processor(processor, "/healthz/live").status,
        get_from_processor(processor, "/healthz/ready").status,
    )


def wait_for_an_archive_failure(processor: DockerContainer) -> None:
    deadline = time.monotonic() + CATCH_UP_TIMEOUT_SECONDS
    while not fetch_logged_events(processor, "archive_query_failed"):
        assert time.monotonic() < deadline, "no archive query failed with the store gone"
        time.sleep(1)


def test_a_processor_started_without_its_history_store_serves_the_live_path_and_catches_up(
    container_network: Network, kafka_bootstrap: str, registry_url: str, store: DockerContainer
) -> None:
    store.get_wrapped_container().stop()
    with running_processor(container_network, kafka_bootstrap, registry_url) as (
        processor,
        platform,
    ):
        started = time.monotonic()
        offset = platform.publish("05001", raw_report("05001", 0))
        [kept] = platform.recorded("05001", T0)
        assert kept["vehicle_number"] == "05001"

        # A minute from the processor's start, by which several starts of the archive have failed.
        time.sleep(max(0.0, started + 60 - time.monotonic()))
        assert health_of(processor) == (200, 200)
        failed = {line["table"] for line in fetch_logged_events(processor, "archive_query_failed")}
        assert failed == {"lake.history.positions", "lake.history.stop_events"}

        store.get_wrapped_container().start()

        [row] = platform.archived(
            POSITIONS,
            [offset],
            topic_id=topic_id_in(kafka_bootstrap, Topic.RAW),
            seconds=CATCH_UP_TIMEOUT_SECONDS,
        )
        assert row["vehicle_number"] == "05001"
        assert len(fetch_logged_events(processor, "processor_started")) == 1


def test_a_history_store_lost_under_running_archive_queries_leaves_the_live_path_running(
    container_network: Network, kafka_bootstrap: str, registry_url: str, store: DockerContainer
) -> None:
    with running_processor(container_network, kafka_bootstrap, registry_url) as (
        processor,
        platform,
    ):
        raw_id = topic_id_in(kafka_bootstrap, Topic.RAW)
        first = platform.publish("05002", raw_report("05002", 0))
        platform.archived(POSITIONS, [first], topic_id=raw_id, seconds=CATCH_UP_TIMEOUT_SECONDS)

        store.get_wrapped_container().stop()
        second = platform.publish("05002", raw_report("05002", 10))
        wait_for_an_archive_failure(processor)

        kept = platform.recorded("05002", T0 + timedelta(seconds=10))
        assert [record["vehicle_number"] for record in kept] == ["05002", "05002"]
        assert health_of(processor) == (200, 200)
        assert fetch_logged_events(processor, "query_terminated") == []

        store.get_wrapped_container().start()

        platform.archived(
            POSITIONS, [first, second], topic_id=raw_id, seconds=CATCH_UP_TIMEOUT_SECONDS
        )
        assert len(fetch_logged_events(processor, "processor_started")) == 1
