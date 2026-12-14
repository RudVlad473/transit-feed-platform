"""The built image archiving the raw topic into the history store's Iceberg tables.

The registry's latest version of the raw subject carries one optional field the tables do not have,
as after an additive schema change, so every case also runs against a schema the table lacks a
field of. The fixtures and the `Platform` helper are in conftest.py.
"""

import base64
import json
import time
from collections.abc import Iterator
from datetime import UTC, date, datetime, timedelta

import pytest
from confluent_kafka import TopicCollection
from confluent_kafka.admin import AdminClient
from confluent_kafka.schema_registry import Schema, SchemaRegistryClient
from confluent_kafka.schema_registry.avro import AvroSerializer
from confluent_kafka.serialization import MessageField, SerializationContext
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
    Record,
    key_of,
    raw_report,
)
from refinement_processor.tests.topic import Topic

# Over the default limit: the longest case took 102 s (2026-12-14, a JVM of its own at every look
# at a table), and the one that starts the containers may also wait STARTUP_TIMEOUT_SECONDS for the
# processor on a loaded host.
pytestmark = [pytest.mark.integration, pytest.mark.enable_socket, pytest.mark.timeout(600)]

POSITIONS = "lake.history.positions"
STOP_EVENTS = "lake.history.stop_events"
ARCHIVE_COLUMNS = (
    "feed_source",
    "kafka_topic_id",
    "kafka_partition",
    "kafka_offset",
    "appended_time",
    "undecoded_value",
)
POSITION_FIELDS = (
    "operator_id",
    "vehicle_number",
    "operating_contractor_id",
    "mode",
    "route_id",
    "designation",
    "direction",
    "headsign",
    "operating_day",
    "start_time",
    "stop_id",
    "event_time",
    "ingest_time",
    "latitude",
    "longitude",
    "heading_degrees",
    "speed_ms",
    "delay_seconds",
)


def decoded_of(row: Record) -> Record:
    """The row without the archive's own columns: what was read out of the record's value."""
    return {name: value for name, value in row.items() if name not in ARCHIVE_COLUMNS}


def base64_of(value: bytes) -> str:
    """How the reader of the tables prints a binary column."""
    return base64.b64encode(value).decode()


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


class TestADecodedRecord:
    def test_a_published_position_is_one_row_of_the_positions_table(
        self, platform: Platform, kafka_bootstrap: str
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

    def test_two_reports_of_one_vehicle_and_event_time_are_two_rows_with_their_own_offsets(
        self, platform: Platform
    ) -> None:
        report = raw_report("04002", 0)

        offsets = [platform.publish("04002", report), platform.publish("04002", report)]

        first, second = platform.archived(POSITIONS, offsets)
        assert [(row["vehicle_number"], row["event_time"]) for row in (first, second)] == [
            ("04002", "2026-12-01T10:00:00.000Z"),
            ("04002", "2026-12-01T10:00:00.000Z"),
        ]
        assert first["kafka_offset"] != second["kafka_offset"]

    def test_a_report_ingested_ten_minutes_late_is_a_row_with_every_field_as_published(
        self, platform: Platform
    ) -> None:
        late = raw_report(
            "04004",
            0,
            ingest_seconds=600,
            operating_contractor_id=17,
            route_id="1007",
            designation="7",
            direction=1,
            headsign="Kamppi",
            operating_day=date(2026, 12, 1),
            start_time="12:00",
            stop_id="1020450",
            heading_degrees=90,
            speed_ms=5.5,
            delay_seconds=-30,
        )

        offset = platform.publish("04004", late)

        [row] = platform.archived(POSITIONS, [offset])
        assert decoded_of(row) == {
            "operator_id": "0055",
            "vehicle_number": "04004",
            "operating_contractor_id": 17,
            "mode": "bus",
            "route_id": "1007",
            "designation": "7",
            "direction": 1,
            "headsign": "Kamppi",
            "operating_day": "2026-12-01",
            "start_time": "12:00",
            "stop_id": "1020450",
            "event_time": "2026-12-01T10:00:00.000Z",
            "ingest_time": "2026-12-01T10:10:00.000Z",
            "latitude": 60.17,
            "longitude": 24.94,
            "heading_degrees": 90,
            "speed_ms": 5.5,
            "delay_seconds": -30,
        }

    def test_a_record_without_the_feed_source_header_is_a_row_with_no_feed_source(
        self, platform: Platform
    ) -> None:
        offset = platform.publish("04005", raw_report("04005", 0))

        [row] = platform.archived(POSITIONS, [offset])
        assert (row["vehicle_number"], row["feed_source"]) == ("04005", None)

    def test_a_stop_event_is_a_row_of_the_stop_events_table_and_of_no_other(
        self, platform: Platform, kafka_bootstrap: str, registry_url: str
    ) -> None:
        vehicle = "04003"
        serialize = AvroSerializer(
            SchemaRegistryClient({"url": registry_url}),
            (REPO_ROOT / "schemas" / "StopEvent.avsc").read_text(encoding="utf-8"),
            conf={"auto.register.schemas": False, "use.latest.version": True},
        )
        arrival = serialize(
            {
                "event_type": "ARS",
                "operator_id": "0055",
                "vehicle_number": vehicle,
                "operating_contractor_id": 17,
                "mode": "bus",
                "route_id": "1007",
                "designation": "7",
                "direction": 1,
                "headsign": "Kamppi",
                "operating_day": date(2026, 12, 1),
                "start_time": "12:00",
                "stop_id": "1020450",
                "event_time": T0,
                "ingest_time": T0 + timedelta(seconds=1),
                "scheduled_time": T0 - timedelta(seconds=30),
                "delay_seconds": 30,
                "latitude": 60.17,
                "longitude": 24.94,
            },
            SerializationContext(Topic.STOP_EVENT, MessageField.VALUE),
        )

        stop_offset = platform.send(
            key_of(vehicle), arrival, topic=Topic.STOP_EVENT, headers=[("feed_source", b"live")]
        )
        position_offset = platform.publish(vehicle, raw_report(vehicle, 0))

        [stop_event] = platform.archived(STOP_EVENTS, [stop_offset])
        platform.archived(POSITIONS, [position_offset])
        assert decoded_of(stop_event) == {
            "event_type": "ARS",
            "operator_id": "0055",
            "vehicle_number": "04003",
            "operating_contractor_id": 17,
            "mode": "bus",
            "route_id": "1007",
            "designation": "7",
            "direction": 1,
            "headsign": "Kamppi",
            "operating_day": "2026-12-01",
            "start_time": "12:00",
            "stop_id": "1020450",
            "event_time": "2026-12-01T10:00:00.000Z",
            "ingest_time": "2026-12-01T10:00:01.000Z",
            "scheduled_time": "2026-12-01T09:59:30.000Z",
            "delay_seconds": 30,
            "latitude": 60.17,
            "longitude": 24.94,
        }
        assert (stop_event["feed_source"], stop_event["undecoded_value"]) == ("live", None)
        # Each table holds its own topic's records only.
        assert {row["kafka_topic_id"] for row in platform.history_rows(STOP_EVENTS)} == {
            topic_id_in(kafka_bootstrap, Topic.STOP_EVENT)
        }
        assert {row["kafka_topic_id"] for row in platform.history_rows(POSITIONS)} == {
            topic_id_in(kafka_bootstrap, Topic.RAW)
        }


class TestAnUndecodedRecord:
    @pytest.mark.parametrize(
        ("value", "kept"),
        [(b"not avro", "bm90IGF2cm8="), (None, None), (b"\x00\x00\x01", "AAAB")],
        ids=["foreign bytes", "null value", "three bytes"],
    )
    def test_a_value_that_is_no_frame_is_a_row_that_keeps_it(
        self, platform: Platform, value: bytes | None, kept: str | None
    ) -> None:
        offset = platform.send(key_of("04009"), value, headers=[("feed_source", b"live")])

        [row] = platform.archived(POSITIONS, [offset])
        assert decoded_of(row) == dict.fromkeys(POSITION_FIELDS)
        assert (row["undecoded_value"], row["feed_source"]) == (kept, "live")

    @pytest.mark.parametrize(
        "payload",
        # A real record's first 7 bytes, which end inside the vehicle number; and bytes that
        # read as a string length no record can hold.
        [b"\x080055\n0", b"\xff" * 16],
        ids=["truncated", "corrupt"],
    )
    def test_bytes_behind_the_header_of_the_querys_version_that_do_not_read_are_kept(
        self, platform: Platform, payload: bytes
    ) -> None:
        value = platform.frame(raw_report("04010", 0))[:5] + payload

        offset = platform.send(key_of("04010"), value)

        [row] = platform.archived(POSITIONS, [offset])
        assert decoded_of(row) == dict.fromkeys(POSITION_FIELDS)
        assert row["undecoded_value"] == base64_of(value)

    def test_a_record_of_a_version_registered_while_the_query_runs_keeps_its_bytes(
        self, platform: Platform, registry_url: str
    ) -> None:
        vehicle = "04006"
        # A row of this record says the query is running, with the version it read at its start.
        platform.archived(POSITIONS, [platform.publish(vehicle, raw_report(vehicle, 0))])
        of_the_read_version = platform.frame(raw_report(vehicle, 10))
        registry = SchemaRegistryClient({"url": registry_url})
        subject = f"{Topic.RAW}-value"
        schema = with_added_field("VehiclePosition.avsc", "added_while_running")
        registry.register_schema(subject, schema)
        version = registry.get_latest_version(subject).version
        assert version is not None
        serialize = AvroSerializer(
            registry, schema.schema_str, conf={"auto.register.schemas": False}
        )
        of_the_newer_version = serialize(
            raw_report(vehicle, 20), SerializationContext(Topic.RAW, MessageField.VALUE)
        )
        assert of_the_newer_version is not None

        try:
            offsets = [
                platform.send(key_of(vehicle), of_the_newer_version),
                platform.send(key_of(vehicle), of_the_read_version),
            ]
            newer, read = platform.archived(POSITIONS, offsets)
        finally:
            # Other cases publish with the latest version, which has to be the one the query reads.
            registry.delete_version(subject, version)

        assert decoded_of(newer) == dict.fromkeys(POSITION_FIELDS)
        assert newer["undecoded_value"] == base64_of(of_the_newer_version)
        assert (read["event_time"], read["undecoded_value"]) == ("2026-12-01T10:00:10.000Z", None)


class TestTheRows:
    def test_a_trigger_with_nothing_new_adds_no_snapshot(self, platform: Platform) -> None:
        snapshots = f"{POSITIONS}.snapshots"
        platform.archived(POSITIONS, [platform.publish("04007", raw_report("04007", 0))])
        before = len(platform.history_rows(snapshots))

        time.sleep(12)  # past two triggers, with nothing published
        idle = len(platform.history_rows(snapshots))
        # One more record shows the query was running all along.
        platform.archived(POSITIONS, [platform.publish("04007", raw_report("04007", 10))])
        after = len(platform.history_rows(snapshots))

        assert (idle, after) == (before, before + 1)

    def test_no_two_rows_share_topic_id_partition_and_offset(self, platform: Platform) -> None:
        report = platform.frame(raw_report("04008", 0))
        offsets = [platform.send(key_of("04008"), report), platform.send(key_of("04008"), report)]
        platform.archived(POSITIONS, offsets)

        rows = platform.history_rows(POSITIONS)

        coordinates = [
            (row["kafka_topic_id"], row["kafka_partition"], row["kafka_offset"]) for row in rows
        ]
        assert len(set(coordinates)) == len(coordinates)
