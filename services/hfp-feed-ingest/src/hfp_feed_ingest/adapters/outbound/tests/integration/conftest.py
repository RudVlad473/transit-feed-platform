"""The Kafka and Schema Registry fixtures of the service's integration conftest, which pytest shows
only to its own folder, handed to the integration cases here."""

from pathlib import Path

import pytest

from hfp_feed_ingest.tests.integration.conftest import (
    dlq_topic,
    local_images,
    stop_event_topic,
    topics,
    vehicle_position_topic,
)
from transit_testing.containers import container_network, kafka_bootstrap, reaper, registry_url
from transit_testing.integration_marker import mark_integration

__all__ = [
    "container_network",
    "dlq_topic",
    "kafka_bootstrap",
    "local_images",
    "reaper",
    "registry_url",
    "stop_event_topic",
    "topics",
    "vehicle_position_topic",
]


def pytest_collection_modifyitems(items: list[pytest.Item]) -> None:
    mark_integration(items, Path(__file__).parent)
