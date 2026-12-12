"""The built image against a registry whose latest schemas carry a field its code does not name.

A registry keeps a newer version after an image is rolled back, and the processor reads the latest
version at start. The fixtures and the `Platform` helper are in conftest.py.
"""

import json

import pytest
from confluent_kafka.schema_registry import Schema, SchemaRegistryClient

from refinement_processor.tests.conftest import REPO_ROOT, T0, Platform, raw_report
from refinement_processor.tests.topic import Topic

# Over the default limit: the case took 52 s alone (2026-12-12), but it pays for three container
# starts and may wait STARTUP_TIMEOUT_SECONDS for the processor on a loaded host.
pytestmark = [pytest.mark.integration, pytest.mark.enable_socket, pytest.mark.timeout(600)]

# Optional, because a field left out of the written record then passes as null without an error.
ADDED_FIELD = {"name": "added_later", "type": ["null", "string"], "default": None}


@pytest.fixture(scope="module")
def registry_url(registry_url: str) -> str:
    """The registry of conftest.py, with `ADDED_FIELD` in a newer version of both subjects."""
    registry = SchemaRegistryClient({"url": registry_url})
    for topic, schema_file in (
        (Topic.RAW, "VehiclePosition.avsc"),
        (Topic.CLEAN, "CleanVehiclePosition.avsc"),
    ):
        schema = json.loads((REPO_ROOT / "schemas" / schema_file).read_text(encoding="utf-8"))
        schema["fields"].append(ADDED_FIELD)
        registry.register_schema(f"{topic}-value", Schema(json.dumps(schema), "AVRO"))
    return registry_url


def test_a_field_the_processor_does_not_name_reaches_the_clean_record(platform: Platform) -> None:
    vehicle = "03001"

    platform.publish(vehicle, raw_report(vehicle, 0, added_later="carried over"))

    [kept] = platform.recorded(vehicle, T0)
    assert kept["added_later"] == "carried over"
