"""Every test in this folder runs a repository script against real tools, and is marked here."""

from pathlib import Path

import pytest

from transit_testing.integration_marker import mark_integration


def pytest_collection_modifyitems(items: list[pytest.Item]) -> None:
    mark_integration(items, Path(__file__).parent)
