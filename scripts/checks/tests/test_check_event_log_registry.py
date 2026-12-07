"""check_event_log_registry.py exits 1 when a topic manifest drifts from the recorded decision."""

import json
from pathlib import Path
from typing import Any

import pytest
import yaml
from check_harness import RunCheck, WriteTree

SCRIPT = "check_event_log_registry.py"
LIVE_TOPIC = "hfp.vehicle-position.v1"
# The recorded decision: one partition, two days (48 h), a byte cap per partition.
RECORDED_RETENTION_MS = "172800000"
RECORDED_RETENTION_BYTES = "81500000000"
INGEST_RECORD = 'PRODUCER = {"partitioner": "murmur2_random", "acks": "all"}\n'


def recorded_topic(name: str = LIVE_TOPIC, **fields: Any) -> dict[str, Any]:
    topic: dict[str, Any] = {
        "name": name,
        "partitions": 1,
        "retention_days": 2,
        "retention_bytes": 81_500_000_000,
        "timestamp_type": "LogAppendTime",
        "created_in_phase": 1,
    }
    topic.update(fields)
    return topic


def event_log(
    topics: list[dict[str, Any]] | None = None, subjects: list[dict[str, Any]] | None = None
) -> dict[str, Any]:
    return {
        "producer_partitioner": "murmur2_random",
        "topics": [recorded_topic()] if topics is None else topics,
        "subjects": [] if subjects is None else subjects,
    }


def kafka_topic(name: str = LIVE_TOPIC, **config: str) -> dict[str, Any]:
    settings = {
        "retention.ms": RECORDED_RETENTION_MS,
        "retention.bytes": RECORDED_RETENTION_BYTES,
        "message.timestamp.type": "LogAppendTime",
        "cleanup.policy": "delete",
        "min.insync.replicas": "1",
    }
    settings.update(config)
    return {
        "apiVersion": "kafka.strimzi.io/v1",
        "kind": "KafkaTopic",
        "metadata": {"name": name, "labels": {"strimzi.io/cluster": "hsl"}},
        "spec": {"partitions": 1, "replicas": 1, "config": settings},
    }


def render(*documents: dict[str, Any]) -> str:
    return yaml.safe_dump_all(documents)


class Fixture:
    """A repository tree under tmp_path and the command-line arguments that point at it."""

    def __init__(self, root: Path, write_tree: WriteTree) -> None:
        self.root = root
        self.write_tree = write_tree

    def arguments(
        self,
        manifests: str,
        log: dict[str, Any] | None = None,
        record: str = INGEST_RECORD,
        schemas: tuple[str, ...] = (),
    ) -> list[str]:
        files = {
            "manifests.yaml": manifests,
            "event-log.json": json.dumps(event_log() if log is None else log),
            "record.py": record,
        }
        files.update({schema: "{}\n" for schema in schemas})
        self.write_tree(self.root, files)
        return [
            "--file",
            str(self.root / "manifests.yaml"),
            "--event-log",
            str(self.root / "event-log.json"),
            "--ingest-record",
            str(self.root / "record.py"),
            "--repo-root",
            str(self.root),
        ]


@pytest.fixture
def fixture(tmp_path: Path, write_tree: WriteTree) -> Fixture:
    return Fixture(tmp_path, write_tree)


def test_manifest_equal_to_the_record_passes(run_check: RunCheck, fixture: Fixture) -> None:
    result = run_check(SCRIPT, *fixture.arguments(render(kafka_topic())))

    assert result.returncode == 0, result.stdout
    assert "checked 1 topics" in result.stdout


def test_manifest_read_from_standard_input_passes(run_check: RunCheck, fixture: Fixture) -> None:
    arguments = fixture.arguments(render(kafka_topic()))
    without_file_option = arguments[2:]

    result = run_check(SCRIPT, *without_file_option, stdin=render(kafka_topic()))

    assert result.returncode == 0, result.stdout


def test_partition_count_one_above_the_record_fails(run_check: RunCheck, fixture: Fixture) -> None:
    topic = kafka_topic()
    topic["spec"]["partitions"] = 2

    result = run_check(SCRIPT, *fixture.arguments(render(topic)))

    assert result.returncode == 1, result.stdout
    assert f"KafkaTopic/{LIVE_TOPIC}: spec.partitions is 2, the record says 1" in result.stdout


def test_partition_count_one_below_the_record_fails(run_check: RunCheck, fixture: Fixture) -> None:
    topic = kafka_topic()
    topic["spec"]["partitions"] = 3

    result = run_check(
        SCRIPT, *fixture.arguments(render(topic), log=event_log([recorded_topic(partitions=4)]))
    )

    assert result.returncode == 1, result.stdout
    assert "spec.partitions is 3, the record says 4" in result.stdout


@pytest.mark.parametrize(
    ("config", "expected"),
    [
        ({"retention.ms": "604800000"}, "retention.ms is 604800000, the record says 172800000"),
        (
            {"retention.bytes": "40000000000"},
            "retention.bytes is 40000000000, the record says 81500000000",
        ),
    ],
)
def test_retention_differing_from_the_record_fails(
    run_check: RunCheck, fixture: Fixture, config: dict[str, str], expected: str
) -> None:
    result = run_check(SCRIPT, *fixture.arguments(render(kafka_topic(**config))))

    assert result.returncode == 1, result.stdout
    assert expected in result.stdout


@pytest.mark.parametrize("missing", ["retention.ms", "retention.bytes"])
def test_manifest_without_a_retention_setting_fails(
    run_check: RunCheck, fixture: Fixture, missing: str
) -> None:
    topic = kafka_topic()
    del topic["spec"]["config"][missing]

    result = run_check(SCRIPT, *fixture.arguments(render(topic)))

    assert result.returncode == 1, result.stdout
    assert f"{missing} is not set" in result.stdout


def test_retention_ms_given_as_a_number_is_read_as_the_same_value(
    run_check: RunCheck, fixture: Fixture
) -> None:
    topic = kafka_topic()
    topic["spec"]["config"]["retention.ms"] = 172_800_000

    result = run_check(SCRIPT, *fixture.arguments(render(topic)))

    assert result.returncode == 0, result.stdout


def test_timestamp_type_equal_to_the_record_passes(run_check: RunCheck, fixture: Fixture) -> None:
    result = run_check(
        SCRIPT,
        *fixture.arguments(
            render(kafka_topic(**{"message.timestamp.type": "CreateTime"})),
            log=event_log([recorded_topic(timestamp_type="CreateTime")]),
        ),
    )

    assert result.returncode == 0, result.stdout


def test_manifest_without_a_timestamp_type_fails(run_check: RunCheck, fixture: Fixture) -> None:
    topic = kafka_topic()
    del topic["spec"]["config"]["message.timestamp.type"]

    result = run_check(SCRIPT, *fixture.arguments(render(topic)))

    assert result.returncode == 1, result.stdout
    assert (
        "KafkaTopic/hfp.vehicle-position.v1: message.timestamp.type is not set, "
        "the record says LogAppendTime" in result.stdout
    )


def test_timestamp_type_create_time_against_the_record_fails(
    run_check: RunCheck, fixture: Fixture
) -> None:
    result = run_check(
        SCRIPT,
        *fixture.arguments(render(kafka_topic(**{"message.timestamp.type": "CreateTime"}))),
    )

    assert result.returncode == 1, result.stdout
    assert "message.timestamp.type is CreateTime, the record says LogAppendTime" in result.stdout


def test_phase_one_topic_with_no_recorded_timestamp_type_fails(
    run_check: RunCheck, fixture: Fixture
) -> None:
    result = run_check(
        SCRIPT,
        *fixture.arguments(
            render(kafka_topic()), log=event_log([recorded_topic(timestamp_type=None)])
        ),
    )

    assert result.returncode == 1, result.stdout
    assert "recorded topic hfp.vehicle-position.v1: timestamp_type is null in the record" in (
        result.stdout
    )


def test_topic_that_is_not_recorded_fails(run_check: RunCheck, fixture: Fixture) -> None:
    result = run_check(
        SCRIPT, *fixture.arguments(render(kafka_topic(), kafka_topic("hfp.extra-topic.v1")))
    )

    assert result.returncode == 1, result.stdout
    assert "KafkaTopic/hfp.extra-topic.v1: not recorded in the event log" in result.stdout


@pytest.mark.parametrize("phase", [2, 5, None])
def test_topic_recorded_for_an_unchecked_phase_fails(
    run_check: RunCheck, fixture: Fixture, phase: int
) -> None:
    later = recorded_topic("hfp.dlq.v1", created_in_phase=phase)

    result = run_check(
        SCRIPT,
        *fixture.arguments(
            render(kafka_topic(), kafka_topic("hfp.dlq.v1")),
            log=event_log([recorded_topic(), later]),
        ),
    )

    assert result.returncode == 1, result.stdout
    expected = f"KafkaTopic/hfp.dlq.v1: recorded for phase {phase}, not one of phases 1, 3, 4"
    assert expected in result.stdout


DLQ_TOPIC = "hfp.dlq.v1"


def dlq_manifest() -> dict[str, Any]:
    return kafka_topic(DLQ_TOPIC, **{"retention.ms": "604800000", "retention.bytes": "500000000"})


def test_phase_four_topic_with_undecided_numbers_fails(
    run_check: RunCheck, fixture: Fixture
) -> None:
    undecided = recorded_topic(
        DLQ_TOPIC,
        partitions=None,
        retention_days=None,
        retention_bytes=None,
        timestamp_type=None,
        created_in_phase=4,
    )

    result = run_check(
        SCRIPT,
        *fixture.arguments(
            render(kafka_topic(), dlq_manifest()), log=event_log([recorded_topic(), undecided])
        ),
    )

    assert result.returncode == 1, result.stdout
    assert f"recorded topic {DLQ_TOPIC}: partitions is null in the record" in result.stdout


def test_phase_four_topic_equal_to_its_record_passes(run_check: RunCheck, fixture: Fixture) -> None:
    decided = recorded_topic(
        DLQ_TOPIC, retention_days=7, retention_bytes=500_000_000, created_in_phase=4
    )

    result = run_check(
        SCRIPT,
        *fixture.arguments(
            render(kafka_topic(), dlq_manifest()), log=event_log([recorded_topic(), decided])
        ),
    )

    assert result.returncode == 0, result.stdout
    assert "checked 2 topics" in result.stdout


CLEAN_TOPIC = "hfp.vehicle-position.clean.v1"
CLEAN_RETENTION_MS = 3_600_000


def recorded_clean_topic(**fields: Any) -> dict[str, Any]:
    """The Clean topic as recorded: an hour in milliseconds, with no day count."""
    topic = {
        "retention_days": None,
        "retention_ms": CLEAN_RETENTION_MS,
        "retention_bytes": 2_000_000_000,
        "created_in_phase": 3,
    }
    topic.update(fields)
    return recorded_topic(CLEAN_TOPIC, **topic)


def clean_manifest(**config: str | int) -> dict[str, Any]:
    manifest = kafka_topic(
        CLEAN_TOPIC,
        **{"retention.ms": str(CLEAN_RETENTION_MS), "retention.bytes": "2000000000"},
    )
    manifest["spec"]["config"].update(config)
    return manifest


def test_phase_three_topic_with_the_recorded_retention_ms_passes(
    run_check: RunCheck, fixture: Fixture
) -> None:
    result = run_check(
        SCRIPT,
        *fixture.arguments(
            render(kafka_topic(), clean_manifest()),
            log=event_log([recorded_topic(), recorded_clean_topic()]),
        ),
    )

    assert result.returncode == 0, result.stdout
    assert "checked 2 topics" in result.stdout


def test_phase_three_topic_with_a_retention_ms_one_above_the_record_fails(
    run_check: RunCheck, fixture: Fixture
) -> None:
    result = run_check(
        SCRIPT,
        *fixture.arguments(
            render(kafka_topic(), clean_manifest(**{"retention.ms": "3600001"})),
            log=event_log([recorded_topic(), recorded_clean_topic()]),
        ),
    )

    assert result.returncode == 1, result.stdout
    assert f"KafkaTopic/{CLEAN_TOPIC}: retention.ms is 3600001, the record says 3600000" in (
        result.stdout
    )


def test_recorded_retention_ms_is_used_over_retention_days(
    run_check: RunCheck, fixture: Fixture
) -> None:
    both = recorded_clean_topic(retention_days=2)

    result = run_check(
        SCRIPT,
        *fixture.arguments(
            render(kafka_topic(), clean_manifest()), log=event_log([recorded_topic(), both])
        ),
    )

    assert result.returncode == 0, result.stdout


def test_phase_three_topic_with_neither_retention_days_nor_retention_ms_fails(
    run_check: RunCheck, fixture: Fixture
) -> None:
    undecided = recorded_clean_topic(retention_ms=None)

    result = run_check(
        SCRIPT,
        *fixture.arguments(
            render(kafka_topic(), clean_manifest()), log=event_log([recorded_topic(), undecided])
        ),
    )

    assert result.returncode == 1, result.stdout
    assert (
        f"recorded topic {CLEAN_TOPIC}: neither retention_days nor retention_ms is set "
        "in the record" in result.stdout
    )


def test_phase_three_topic_with_no_manifest_fails(run_check: RunCheck, fixture: Fixture) -> None:
    result = run_check(
        SCRIPT,
        *fixture.arguments(
            render(kafka_topic()), log=event_log([recorded_topic(), recorded_clean_topic()])
        ),
    )

    assert result.returncode == 1, result.stdout
    assert f"{CLEAN_TOPIC}: recorded for phase 3 but no KafkaTopic creates it" in result.stdout


def test_phase_one_topic_with_no_manifest_fails(run_check: RunCheck, fixture: Fixture) -> None:
    second = recorded_topic("hfp.second.v1")

    result = run_check(
        SCRIPT, *fixture.arguments(render(kafka_topic()), log=event_log([recorded_topic(), second]))
    )

    assert result.returncode == 1, result.stdout
    assert "hfp.second.v1: recorded for phase 1 but no KafkaTopic creates it" in result.stdout


@pytest.mark.parametrize("field", ["partitions", "retention_bytes"])
def test_phase_one_topic_with_an_undecided_number_fails(
    run_check: RunCheck, fixture: Fixture, field: str
) -> None:
    result = run_check(
        SCRIPT,
        *fixture.arguments(render(kafka_topic()), log=event_log([recorded_topic(**{field: None})])),
    )

    assert result.returncode == 1, result.stdout
    assert f"{LIVE_TOPIC}: {field} is null in the record" in result.stdout


def test_phase_one_topic_with_no_retention_days_and_no_retention_ms_fails(
    run_check: RunCheck, fixture: Fixture
) -> None:
    result = run_check(
        SCRIPT,
        *fixture.arguments(
            render(kafka_topic()), log=event_log([recorded_topic(retention_days=None)])
        ),
    )

    assert result.returncode == 1, result.stdout
    assert f"recorded topic {LIVE_TOPIC}: neither retention_days nor retention_ms is set" in (
        result.stdout
    )


def test_later_phase_topic_may_keep_undecided_numbers(
    run_check: RunCheck, fixture: Fixture
) -> None:
    later = recorded_topic(
        "hfp.dlq.v1",
        partitions=None,
        retention_days=None,
        retention_bytes=None,
        created_in_phase=2,
    )

    result = run_check(
        SCRIPT, *fixture.arguments(render(kafka_topic()), log=event_log([recorded_topic(), later]))
    )

    assert result.returncode == 0, result.stdout


@pytest.mark.parametrize(
    "name",
    [
        "Hfp.vehicle-position.v1",
        "hfp.Vehicle-position.v1",
        "hfp.vehicle_position.v1",
        "hfp.vehicle-position",
        "hfp.vehicle-position.v",
        "vehicle-position.v1",
        "hfp..v1",
        "hfp.vehicle-position.v1.",
    ],
)
def test_topic_name_off_the_naming_rule_fails(
    run_check: RunCheck, fixture: Fixture, name: str
) -> None:
    result = run_check(
        SCRIPT,
        *fixture.arguments(render(kafka_topic(name)), log=event_log([recorded_topic(name)])),
    )

    assert result.returncode == 1, result.stdout
    assert f"KafkaTopic/{name}: name does not match" in result.stdout


@pytest.mark.parametrize(
    "name",
    [LIVE_TOPIC, "drill.hfp.vehicle-position.v1", "hfp.dlq.v1", "hfp.vehicle-position.5m.v12"],
)
def test_topic_name_on_the_naming_rule_passes(
    run_check: RunCheck, fixture: Fixture, name: str
) -> None:
    result = run_check(
        SCRIPT,
        *fixture.arguments(render(kafka_topic(name)), log=event_log([recorded_topic(name)])),
    )

    assert result.returncode == 0, result.stdout


def test_recorded_name_off_the_naming_rule_fails_even_with_no_manifest(
    run_check: RunCheck, fixture: Fixture
) -> None:
    bad = recorded_topic("Hfp.Dlq", created_in_phase=2)

    result = run_check(
        SCRIPT, *fixture.arguments(render(kafka_topic()), log=event_log([recorded_topic(), bad]))
    )

    assert result.returncode == 1, result.stdout
    assert "recorded topic Hfp.Dlq: name does not match" in result.stdout


def test_ingest_partitioner_differing_from_the_record_fails(
    run_check: RunCheck, fixture: Fixture
) -> None:
    record = 'PRODUCER = {"partitioner": "consistent_random", "acks": "all"}\n'

    result = run_check(SCRIPT, *fixture.arguments(render(kafka_topic()), record=record))

    assert result.returncode == 1, result.stdout
    assert "partitioner is consistent_random, the record says murmur2_random" in result.stdout


def test_ingest_record_with_no_partitioner_fails(run_check: RunCheck, fixture: Fixture) -> None:
    result = run_check(
        SCRIPT, *fixture.arguments(render(kafka_topic()), record='PRODUCER = {"acks": "all"}\n')
    )

    assert result.returncode == 1, result.stdout
    assert "no partitioner literal found" in result.stdout


def test_ingest_partitioner_is_read_whatever_the_formatting(
    run_check: RunCheck, fixture: Fixture
) -> None:
    record = "options = dict(\n    x=1,\n)\nother = {\n  'partitioner' :\n 'murmur2_random'}\n"

    result = run_check(SCRIPT, *fixture.arguments(render(kafka_topic()), record=record))

    assert result.returncode == 0, result.stdout


def test_phase_one_subject_with_no_schema_file_fails(run_check: RunCheck, fixture: Fixture) -> None:
    subject = {
        "name": "hfp.vehicle-position.v1-value",
        "schema": "schemas/VehiclePosition.avsc",
        "register_in_phase": 1,
    }

    result = run_check(
        SCRIPT, *fixture.arguments(render(kafka_topic()), log=event_log(subjects=[subject]))
    )

    assert result.returncode == 1, result.stdout
    assert (
        "subject hfp.vehicle-position.v1-value: schema file schemas/VehiclePosition.avsc "
        "does not exist" in result.stdout
    )


def test_phase_one_subject_with_its_schema_file_passes(
    run_check: RunCheck, fixture: Fixture
) -> None:
    subject = {
        "name": "hfp.vehicle-position.v1-value",
        "schema": "schemas/VehiclePosition.avsc",
        "register_in_phase": 1,
    }

    result = run_check(
        SCRIPT,
        *fixture.arguments(
            render(kafka_topic()),
            log=event_log(subjects=[subject]),
            schemas=("schemas/VehiclePosition.avsc",),
        ),
    )

    assert result.returncode == 0, result.stdout


def test_phase_three_subject_with_no_schema_file_fails(
    run_check: RunCheck, fixture: Fixture
) -> None:
    subject = {
        "name": "hfp.vehicle-position.clean.v1-value",
        "schema": "schemas/CleanVehiclePosition.avsc",
        "register_in_phase": 3,
    }

    result = run_check(
        SCRIPT, *fixture.arguments(render(kafka_topic()), log=event_log(subjects=[subject]))
    )

    assert result.returncode == 1, result.stdout
    assert (
        "subject hfp.vehicle-position.clean.v1-value: schema file "
        "schemas/CleanVehiclePosition.avsc does not exist" in result.stdout
    )


def test_phase_four_subject_with_no_schema_file_fails(
    run_check: RunCheck, fixture: Fixture
) -> None:
    subject = {
        "name": "hfp.stop-event.v1-value",
        "schema": "schemas/StopEvent.avsc",
        "register_in_phase": 4,
    }

    result = run_check(
        SCRIPT, *fixture.arguments(render(kafka_topic()), log=event_log(subjects=[subject]))
    )

    assert result.returncode == 1, result.stdout
    assert (
        "subject hfp.stop-event.v1-value: schema file schemas/StopEvent.avsc does not exist"
        in result.stdout
    )


def test_later_phase_subject_may_have_no_schema_file_yet(
    run_check: RunCheck, fixture: Fixture
) -> None:
    subject = {"name": "x-value", "schema": "schemas/Later.avsc", "register_in_phase": 2}

    result = run_check(
        SCRIPT, *fixture.arguments(render(kafka_topic()), log=event_log(subjects=[subject]))
    )

    assert result.returncode == 0, result.stdout


def test_an_unchecked_phase_entry_does_not_hide_the_entries_after_it(
    run_check: RunCheck, fixture: Fixture
) -> None:
    later = recorded_topic("hfp.later.v1", created_in_phase=2)
    unmade = recorded_topic("hfp.second.v1")
    subjects = [
        {"name": "later-value", "schema": "schemas/Later.avsc", "register_in_phase": 2},
        {"name": "broken-value", "schema": "schemas/Broken.avsc", "register_in_phase": 3},
    ]

    result = run_check(
        SCRIPT,
        *fixture.arguments(
            render(kafka_topic()),
            log=event_log([recorded_topic(), later, unmade], subjects=subjects),
        ),
    )

    assert "hfp.second.v1: recorded for phase 1 but no KafkaTopic creates it" in result.stdout
    assert "subject broken-value: schema file schemas/Broken.avsc does not exist" in result.stdout


def test_a_retention_bytes_violation_names_the_topic_and_the_setting(
    run_check: RunCheck, fixture: Fixture
) -> None:
    topic = kafka_topic(**{"retention.bytes": "1"})

    result = run_check(SCRIPT, *fixture.arguments(render(topic)))

    assert (
        f"KafkaTopic/{LIVE_TOPIC}: retention.bytes is 1, the record says 81500000000"
        in result.stdout.splitlines()
    )


@pytest.mark.parametrize("setting", [True, "true", None])
def test_kafka_with_automatic_topic_creation_on_fails(
    run_check: RunCheck, fixture: Fixture, setting: object
) -> None:
    config: dict[str, object] = {}
    if setting is not None:
        config["auto.create.topics.enable"] = setting
    kafka = {
        "apiVersion": "kafka.strimzi.io/v1",
        "kind": "Kafka",
        "metadata": {"name": "hsl"},
        "spec": {"kafka": {"config": config}},
    }

    result = run_check(SCRIPT, *fixture.arguments(render(kafka_topic(), kafka)))

    assert result.returncode == 1, result.stdout
    assert "Kafka/hsl: auto.create.topics.enable is not false" in result.stdout


def test_kafka_with_automatic_topic_creation_off_passes(
    run_check: RunCheck, fixture: Fixture
) -> None:
    kafka = {
        "apiVersion": "kafka.strimzi.io/v1",
        "kind": "Kafka",
        "metadata": {"name": "hsl"},
        "spec": {"kafka": {"config": {"auto.create.topics.enable": False}}},
    }

    result = run_check(SCRIPT, *fixture.arguments(render(kafka_topic(), kafka)))

    assert result.returncode == 0, result.stdout


def test_input_with_no_kafka_topic_exits_2(run_check: RunCheck, fixture: Fixture) -> None:
    unrelated = {"apiVersion": "v1", "kind": "ConfigMap", "metadata": {"name": "x"}}

    result = run_check(SCRIPT, *fixture.arguments(render(unrelated)))

    assert result.returncode == 2, result.stdout
    assert "checked 0 topics" in result.stdout


def test_unreadable_event_log_fails(run_check: RunCheck, fixture: Fixture) -> None:
    arguments = fixture.arguments(render(kafka_topic()))
    (fixture.root / "event-log.json").write_text("{not json", encoding="utf-8")

    result = run_check(SCRIPT, *arguments)

    assert result.returncode == 1, result.stdout
    assert "event log" in result.stdout
