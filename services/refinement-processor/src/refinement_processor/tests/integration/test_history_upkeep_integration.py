"""The built image's history upkeep over archived history.

The records are published with their own record times, noon UTC, so the archive's append time falls
on the days they name. The fixtures and the `Platform` helper are in conftest.py.
"""

from collections import Counter
from collections.abc import Collection, Iterator
from dataclasses import dataclass
from datetime import UTC, date, datetime, timedelta
from pathlib import Path

import pytest
from confluent_kafka.admin import AdminClient

# The package re-exports these without saying so, which `mypy --strict` does not accept.
from confluent_kafka.admin._config import AlterConfigOpType, ConfigEntry, ConfigResource
from confluent_kafka.schema_registry import SchemaRegistryClient
from confluent_kafka.schema_registry.avro import AvroSerializer
from confluent_kafka.serialization import MessageField, SerializationContext
from testcontainers.core.container import DockerContainer
from testcontainers.core.network import Network

from refinement_processor.tests.integration.conftest import (
    RAW_SCHEMA,
    REPO_ROOT,
    STARTUP_TIMEOUT_SECONDS,
    T0,
    Platform,
    frames,
    parse_logged_events,
    recreate_topic,
    remove_newest_commit,
    running_processor,
    topic_id_in,
)
from refinement_processor.tests.topic import Topic
from transit_testing.containers import TIMEOUT_SECONDS

# Over the default limit: a case starts a processor, archives three chunks and runs the upkeep.
# The longest case took 224 s with its setup (2026-12-17).
# ast-grep-ignore: raised-test-limit
pytestmark = pytest.mark.timeout(1500)

POSITIONS = "lake.history.positions"
STOP_EVENTS = "lake.history.stop_events"
DAYS = range(11, 21)
# The records of each day in each chunk. A chunk is archived before the next is published, so
# every day's partition is written once per chunk and holds a data file for each before the upkeep.
CHUNKS = (4, 3, 3)
# One past `retain_last` of expire_snapshots.sql, whatever the archive committed.
SNAPSHOTS_PAST_RETENTION = 101
STOP_EVENT_SCHEMA = (REPO_ROOT / "schemas" / "StopEvent.avsc").read_text(encoding="utf-8")
# Kafka refuses a CreateTime this far ahead of its clock; the days run to 2026-12-20.
ONE_YEAR_MS = 365 * 24 * 60 * 60 * 1000


@dataclass(frozen=True)
class ArchivedDays:
    platform: Platform
    positions_topic_id: str
    stop_events_topic_id: str

    def topic_id_of(self, table: str) -> str:
        return {POSITIONS: self.positions_topic_id, STOP_EVENTS: self.stop_events_topic_id}[table]


def noon_ms(day: int) -> int:
    return int(datetime(2026, 12, day, 12, tzinfo=UTC).timestamp() * 1000)


def stamps(records_per_day: int) -> list[int]:
    return [noon_ms(day) for day in DAYS for _ in range(records_per_day)]


def keep_records_of_any_date(kafka_bootstrap: str, topics: Collection[Topic]) -> None:
    """Let the topics take and keep records stamped with the days here, whatever today is.

    The days are fixed, so they age past the default retention of 7 days, and the broker may then
    delete them before the archive reads them; retention.ms -1 is no time limit.
    """
    admin = AdminClient({"bootstrap.servers": kafka_bootstrap})
    entries = [
        ConfigEntry(name, value, incremental_operation=AlterConfigOpType.SET)
        for name, value in (
            ("message.timestamp.after.max.ms", str(ONE_YEAR_MS)),
            ("retention.ms", "-1"),
        )
    ]
    resources = [
        ConfigResource(ConfigResource.Type.TOPIC, topic.value, incremental_configs=entries)
        for topic in topics
    ]
    for future in admin.incremental_alter_configs(resources).values():
        future.result(timeout=TIMEOUT_SECONDS)


def stop_event_frames(registry_url: str, count: int) -> list[bytes]:
    serialize = AvroSerializer(
        SchemaRegistryClient({"url": registry_url}),
        STOP_EVENT_SCHEMA,
        conf={"auto.register.schemas": False, "use.latest.version": True},
    )
    context = SerializationContext(Topic.STOP_EVENT, MessageField.VALUE)
    serialized = [
        serialize(
            {
                "event_type": "ARS",
                "operator_id": "0055",
                "vehicle_number": "08002",
                "operating_contractor_id": None,
                "mode": "bus",
                "route_id": None,
                "designation": None,
                "direction": None,
                "headsign": None,
                "operating_day": date(2026, 12, 1),
                "start_time": None,
                "stop_id": "1020450",
                "event_time": T0 + timedelta(seconds=seconds),
                "ingest_time": T0 + timedelta(seconds=seconds + 1),
                "scheduled_time": None,
                "delay_seconds": None,
                "latitude": 60.17,
                "longitude": 24.94,
            },
            context,
        )
        for seconds in range(count)
    ]
    return [value for value in serialized if value is not None]


@pytest.fixture
def archived_days(
    container_network: Network,
    kafka_bootstrap: str,
    registry_url: str,
    history_store: DockerContainer,
) -> Iterator[ArchivedDays]:
    """Ten days of records archived into both tables, the processor still running."""
    recreate_topic(kafka_bootstrap, Topic.STOP_EVENT)
    with running_processor(container_network, kafka_bootstrap, registry_url) as (_, platform):
        keep_records_of_any_date(kafka_bootstrap, [Topic.RAW, Topic.STOP_EVENT])
        days = ArchivedDays(
            platform,
            positions_topic_id=topic_id_in(kafka_bootstrap, Topic.RAW),
            stop_events_topic_id=topic_id_in(kafka_bootstrap, Topic.STOP_EVENT),
        )
        for records_per_day in CHUNKS:
            count = records_per_day * len(DAYS)
            positions = platform.publish_frames(
                frames(registry_url, RAW_SCHEMA, "08001", count),
                timestamps_ms=stamps(records_per_day),
            )
            stop_events = platform.publish_frames(
                stop_event_frames(registry_url, count),
                topic=Topic.STOP_EVENT,
                timestamps_ms=stamps(records_per_day),
            )
            platform.archived(POSITIONS, positions, topic_id=days.positions_topic_id)
            platform.archived(STOP_EVENTS, stop_events, topic_id=days.stop_events_topic_id)
        yield days


def records_per_day(days: ArchivedDays, table: str) -> Counter[str]:
    """How many records of the case's topic the table holds for each day of its append time."""
    rows = days.platform.history_rows(table)
    topic_id = days.topic_id_of(table)
    return Counter(
        str(row["appended_time"])[:10] for row in rows if row["kafka_topic_id"] == topic_id
    )


def data_files_of_day(days: ArchivedDays, table: str, day: str) -> int:
    files = days.platform.history_rows(f"{table}.files")
    # Content 0 is a data file; a delete file is 1 or 2.
    return sum(
        1 for row in files if row["content"] == 0 and row["partition"] == {"appended_time_day": day}
    )


def ingest_seconds_of_day(days: ArchivedDays, table: str, day: str) -> list[float]:
    """Seconds from T0 to each row's Ingest time, for one day's rows of the case's topic in the
    order they are read.

    The rows of a day that is one file are read in the file's order.
    """
    rows = days.platform.history_rows(table)
    topic_id = days.topic_id_of(table)
    return [
        (datetime.fromisoformat(str(row["ingest_time"])) - T0).total_seconds()
        for row in rows
        if row["kafka_topic_id"] == topic_id and str(row["appended_time"])[:10] == day
    ]


def snapshots_of(days: ArchivedDays, table: str) -> int:
    return len(days.platform.history_rows(f"{table}.snapshots"))


def fetch_manifest_count(days: ArchivedDays, table: str) -> int:
    return len(days.platform.history_rows(f"{table}.manifests"))


def observe_tidying(days: ArchivedDays, table: str, upkeep_output: str) -> dict[str, object]:
    """What the upkeep's tidy steps did to the table: the steps it logged, then what it holds."""
    logged = parse_logged_events(upkeep_output, "upkeep_step")
    return {
        "steps": [line["step"] for line in logged if line["table"] == table],
        "snapshots": snapshots_of(days, table),
        "manifests": fetch_manifest_count(days, table),
    }


def test_one_upkeep_run_compacts_the_seven_days_up_to_its_date_and_tidies_both_tables(
    archived_days: ArchivedDays,
) -> None:
    tables = (POSITIONS, STOP_EVENTS)
    archived_days.platform.create_snapshots(tables, SNAPSHOTS_PAST_RETENTION)
    for table in tables:
        assert data_files_of_day(archived_days, table, "2026-12-20") > 1
        assert snapshots_of(archived_days, table) > 100
        assert fetch_manifest_count(archived_days, table) > 1

    upkeep_output = archived_days.platform.run_upkeep("2026-12-20")

    for table in tables:
        assert records_per_day(archived_days, table) == {
            "2026-12-14": 10,
            "2026-12-15": 10,
            "2026-12-16": 10,
            "2026-12-17": 10,
            "2026-12-18": 10,
            "2026-12-19": 10,
            "2026-12-20": 10,
        }
        assert data_files_of_day(archived_days, table, "2026-12-20") == 1
        # The chunks reached the day in the order 36 to 39, then 27 to 29 twice.
        assert ingest_seconds_of_day(archived_days, table, "2026-12-20") == [
            *[28, 28, 29, 29, 30, 30],
            *[37, 38, 39, 40],
        ]
    # The one manifest is SPIKE-05's outcome (69 into 1): the manifests here are a few kilobytes,
    # far under the 8 MB Iceberg rewrites to.
    tidied = {
        "steps": [
            "delete_expired_days",
            "set_row_group_size",
            "compact_day",
            "rewrite_manifests",
            "expire_snapshots",
            "remove_orphan_files",
        ],
        "snapshots": 100,
        "manifests": 1,
    }
    assert {table: observe_tidying(archived_days, table, upkeep_output) for table in tables} == {
        POSITIONS: tidied,
        STOP_EVENTS: tidied,
    }


def records_of(days: ArchivedDays, table: str) -> Counter[tuple[str, int, int]]:
    """How many rows the table holds for each topic id, partition and offset of the case's topic."""
    topic_id = days.topic_id_of(table)
    return Counter(
        (topic_id, int(str(row["kafka_partition"])), int(str(row["kafka_offset"])))
        for row in days.platform.history_rows(table)
        if row["kafka_topic_id"] == topic_id
    )


def test_the_upkeep_run_again_and_for_an_earlier_date_leaves_the_records_the_first_run_left(
    archived_days: ArchivedDays,
) -> None:
    archived_days.platform.run_upkeep("2026-12-20")
    first = {table: records_of(archived_days, table) for table in (POSITIONS, STOP_EVENTS)}
    # Ten records a day for the seven days kept, so an empty table cannot equal itself.
    assert {table: records.total() for table, records in first.items()} == {
        POSITIONS: 70,
        STOP_EVENTS: 70,
    }

    # One case for both reruns: each would otherwise start the whole system.
    for run_date in ("2026-12-20", "2026-12-18"):
        archived_days.platform.run_upkeep(run_date)

        again = {table: records_of(archived_days, table) for table in (POSITIONS, STOP_EVENTS)}
        assert again == first, run_date


def test_a_batch_replayed_after_an_upkeep_run_adds_no_row(
    container_network: Network,
    kafka_bootstrap: str,
    registry_url: str,
    history_store: DockerContainer,
    checkpoints: Path,
) -> None:
    # Every record is of 2026-12-20, so the upkeep compacts the partition the archive wrote to
    # and its newer snapshots stand where the replayed batch's own commit was.
    with running_processor(container_network, kafka_bootstrap, registry_url, checkpoints) as (
        processor,
        platform,
    ):
        keep_records_of_any_date(kafka_bootstrap, [Topic.RAW])
        topic_id = topic_id_in(kafka_bootstrap, Topic.RAW)
        published: list[int] = []
        for vehicle in ("08011", "08012"):
            chunk = platform.publish_frames(
                frames(registry_url, RAW_SCHEMA, vehicle, 100), timestamps_ms=[noon_ms(20)] * 100
            )
            platform.archived(POSITIONS, chunk, topic_id=topic_id)
            published += chunk

        processor.get_wrapped_container().stop(timeout=60)
        remove_newest_commit(checkpoints)
        platform.run_upkeep("2026-12-20")

        processor.get_wrapped_container().start()
        third = platform.publish_frames(
            frames(registry_url, RAW_SCHEMA, "08013", 100), timestamps_ms=[noon_ms(20)] * 100
        )
        platform.archived(POSITIONS, third, topic_id=topic_id, seconds=STARTUP_TIMEOUT_SECONDS)

        assert [*published, *third] == list(range(300))
        rows = platform.history_rows(POSITIONS)
        offsets = sorted(
            int(str(row["kafka_offset"])) for row in rows if row["kafka_topic_id"] == topic_id
        )
        assert offsets == list(range(300))
