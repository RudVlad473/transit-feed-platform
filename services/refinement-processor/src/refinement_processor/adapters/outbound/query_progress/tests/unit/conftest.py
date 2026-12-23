"""The fixtures the unit cases of the query progress adapters share."""

import pytest
from prometheus_client import CollectorRegistry


@pytest.fixture
def registry() -> CollectorRegistry:
    """A Prometheus registry of the case's own."""
    return CollectorRegistry()
