"""The built image archiving the raw topic into the history store's Iceberg tables.

The registry's latest version of the raw subject carries one optional field the tables do not have,
as after an additive schema change, so every case also runs against a schema the table lacks a
field of. The fixtures and the `Platform` helper are in conftest.py.
"""

import json
from collections.abc import Iterator
from datetime import UTC, datetime, timedelta

import pytest
from confluent_kafka import TopicCollection
from confluent_kafka.admin import AdminClient
from confluent_kafka.schema_registry import Schema, SchemaRegistryClient
from testcontainers.core.container import DockerContainer
from testcontainers.core.network import Network

from refinement_processor.tests.conftest import (
    HEALTH_PORT,
    HISTORY_ENVIRONMENT,
    PROCESSOR_MEMORY_LIMIT,
    REPO_ROOT,
    T0,
    TIMEOUT_SECONDS,
    Platform,
    raw_report,
)
from refinement_processor.tests.topic import Topic

# Over the default limit: a case pays for the containers' starts and for a JVM of its own at every
# look at a table.
pytestmark = [pytest.mark.integration, pytest.mark.enable_socket, pytest.mark.timeout(900)]

POSITIONS = "lake.history.positions"


def with_added_field(schema_file: str, name: str) -> Schema:
    """The schema of `schema_file` with one more optional field, `name`."""
    schema = json.loads((REPO_ROOT / "schemas" / schema_file).read_text(encoding="utf-8"))
    schema["fields"].append({"name": name, "type": ["null", "string"], "default": None})
    return Schema(json.dumps(schema), "AVRO")


def topic_id_in(kafka_bootstrap: str, topic: Topic) -> str:
    admin = AdminClient({"bootstrap.servers": kafka_bootstrap})
    described = admin.describe_topics(TopicCollection([topic]))[topic]
    return str(described.result(timeout=TIMEOUT_SECONDS).topic_id)


def millisecond_before_now() -> datetime:
    # Kafka keeps a record's time to the millisecond, cut off.
    return datetime.now(UTC) - timedelta(milliseconds=1)


@pytest.fixture(scope="module")
def registry_url(registry_url: str) -> str:
    """The registry of conftest.py with `added_later` in a newer version of both subjects.

    The Clean subject gets it too: the live query writes every raw field, and fails on one the
    Clean schema lacks.
    """
    registry = SchemaRegistryClient({"url": registry_url})
    for topic, schema_file in (
        (Topic.RAW, "VehiclePosition.avsc"),
        (Topic.CLEAN, "CleanVehiclePosition.avsc"),
    ):
        schema = with_added_field(schema_file, "added_later")
        registry.register_schema(f"{topic}-value", schema)
    return registry_url


@pytest.fixture(scope="module")
def processor(
    container_network: Network, registry_url: str, history_store: None
) -> Iterator[DockerContainer]:
    container = (
        DockerContainer("refinement-processor:dev")
        .with_network(container_network)
        .with_exposed_ports(HEALTH_PORT)
        .with_envs(**HISTORY_ENVIRONMENT)
        .with_kwargs(mem_limit=PROCESSOR_MEMORY_LIMIT)
    )
    with container:
        yield container


def test_a_published_position_is_one_row_of_the_positions_table(
    platform: Platform, kafka_bootstrap: str
) -> None:
    vehicle = "04001"
    before = millisecond_before_now()

    offset = platform.publish(
        vehicle,
        raw_report(vehicle, 0, added_later="not stored"),
        headers=[("feed_source", b"test")],
    )
    after = datetime.now(UTC)

    [row] = platform.archived(POSITIONS, [offset])
    assert (row["operator_id"], row["vehicle_number"]) == ("0055", "04001")
    assert row["kafka_topic_id"] == topic_id_in(kafka_bootstrap, Topic.RAW)
    assert row["kafka_partition"] == 0
    assert before <= datetime.fromisoformat(str(row["appended_time"])) <= after
    assert row["feed_source"] == "test"
    assert row["undecoded_value"] is None
    assert "added_later" not in row
    [kept] = platform.recorded(vehicle, T0)
    assert kept["vehicle_number"] == "04001"
