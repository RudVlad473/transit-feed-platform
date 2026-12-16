"""The marks of an integration test, taken from the folder the test is in."""

from pathlib import Path

import pytest


def mark_integration(items: list[pytest.Item], folder: Path) -> None:
    """Mark the items collected under `folder` as integration tests, which may open sockets.

    For an `integration/conftest.py`'s `pytest_collection_modifyitems`, which is handed the whole
    run's items.
    """
    for item in items:
        if item.path.is_relative_to(folder):
            item.add_marker(pytest.mark.integration)
            item.add_marker(pytest.mark.enable_socket)
