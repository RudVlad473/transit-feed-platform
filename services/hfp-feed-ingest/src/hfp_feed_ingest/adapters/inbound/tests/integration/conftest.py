"""The broker and flag-service fixtures of the service's integration conftest, which pytest shows
only to its own folder, handed to the integration cases here."""

from pathlib import Path

import pytest

from hfp_feed_ingest.tests.integration.conftest import flag_service, local_images, mqtt_address
from transit_testing.containers import container_network, reaper
from transit_testing.integration_marker import mark_integration

__all__ = ["container_network", "flag_service", "local_images", "mqtt_address", "reaper"]


def pytest_collection_modifyitems(items: list[pytest.Item]) -> None:
    mark_integration(items, Path(__file__).parent)
