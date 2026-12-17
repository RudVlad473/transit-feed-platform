"""The built image when its raw topic is wiped or trimmed.

The topic is deleted and created again, as a Kafka wipe leaves it, or its oldest records are trimmed
away under a stopped processor. The new topic's offsets start at 0 again. Fewer records than the
archive had read, and it must not wait for its old offset; more, and it must not skip to it. Trimmed
records are logged as lost. Each case starts a processor of its own on topics created again, and the
fixtures and the `Platform` helper are in conftest.py.
"""

import pytest
from confluent_kafka import TopicPartition
from confluent_kafka.admin import AdminClient
from confluent_kafka.schema_registry import SchemaRegistryClient
from testcontainers.core.container import DockerContainer
from testcontainers.core.network import Network

from refinement_processor.tests.integration.conftest import (
    RAW_SCHEMA,
    T0,
    fetch_logged_events,
    frames,
    get_from_processor,
    key_of,
    raw_report,
    recreate_topic,
    running_processor,
    topic_id_in,
    wait_for_logged_events,
    with_added_field,
)
from refinement_processor.tests.topic import Topic
from transit_testing.containers import TIMEOUT_SECONDS

# Over the default limit: a case may wait STARTUP_TIMEOUT_SECONDS for its processor on a loaded
# host, and then for the archive. The longest case took 93 s (2026-12-17).
# ast-grep-ignore: raised-test-limit
pytestmark = pytest.mark.timeout(900)

POSITIONS = "lake.history.positions"


def recreations_logged(processor: DockerContainer) -> list[tuple[str, str, str]]:
    return [
        (line["table"], line["old_topic_id"], line["new_topic_id"])
        for line in fetch_logged_events(processor, "topic_recreated")
    ]


def trim_before(kafka_bootstrap: str, topic: Topic, offset: int) -> None:
    """Delete the records of the topic's one partition before `offset`, as retention would."""
    admin = AdminClient({"bootstrap.servers": kafka_bootstrap})
    [trimmed] = admin.delete_records([TopicPartition(topic, 0, offset)]).values()
    assert trimmed.result(timeout=TIMEOUT_SECONDS).low_watermark == offset


def test_records_trimmed_past_the_archive_are_logged_as_lost_and_the_rest_archived(
    container_network: Network,
    kafka_bootstrap: str,
    registry_url: str,
    history_store: DockerContainer,
) -> None:
    with running_processor(container_network, kafka_bootstrap, registry_url) as (
        processor,
        platform,
    ):
        topic_id = topic_id_in(kafka_bootstrap, Topic.RAW)
        read = platform.publish_frames(frames(registry_url, RAW_SCHEMA, "06021", 200))
        platform.archived(POSITIONS, read, topic_id=topic_id)

        processor.get_wrapped_container().stop(timeout=60)
        later = platform.publish_frames(frames(registry_url, RAW_SCHEMA, "06022", 150))
        trim_before(kafka_bootstrap, Topic.RAW, 300)
        processor.get_wrapped_container().start()

        assert later == list(range(200, 350))
        rows = platform.archived(POSITIONS, range(300, 350), topic_id=topic_id)
        assert [row["vehicle_number"] for row in rows] == ["06022"] * 50
        # Spark reports a batch's progress after its rows can already be read.
        lost = wait_for_logged_events(processor, "offsets_lost", TIMEOUT_SECONDS)
        assert [(line["table"], line["partition"], line["lost"]) for line in lost] == [
            (POSITIONS, "0", "100")
        ]


def test_a_topic_recreated_while_the_processor_is_stopped_is_archived_from_its_start(
    container_network: Network,
    kafka_bootstrap: str,
    registry_url: str,
    history_store: DockerContainer,
) -> None:
    with running_processor(container_network, kafka_bootstrap, registry_url) as (
        processor,
        platform,
    ):
        old_id = topic_id_in(kafka_bootstrap, Topic.RAW)
        old = platform.publish_frames(frames(registry_url, RAW_SCHEMA, "06011", 100))
        platform.archived(POSITIONS, old, topic_id=old_id)

        processor.get_wrapped_container().stop(timeout=60)
        new_id = recreate_topic(kafka_bootstrap, Topic.RAW)
        new = platform.publish_frames(frames(registry_url, RAW_SCHEMA, "06012", 30))
        processor.get_wrapped_container().start()

        assert new == list(range(30))
        rows = platform.archived(POSITIONS, new, topic_id=new_id)
        assert [row["vehicle_number"] for row in rows] == ["06012"] * 30
        kept = platform.archived(POSITIONS, old, topic_id=old_id)
        assert [row["vehicle_number"] for row in kept] == ["06011"] * 100
        assert recreations_logged(processor) == [(POSITIONS, old_id, new_id)]


def test_a_topic_recreated_under_a_running_processor_is_archived_from_its_start(
    container_network: Network,
    kafka_bootstrap: str,
    registry_url: str,
    history_store: DockerContainer,
) -> None:
    registry = SchemaRegistryClient({"url": registry_url})
    subjects = [f"{Topic.RAW}-value", f"{Topic.CLEAN}-value"]
    with running_processor(container_network, kafka_bootstrap, registry_url) as (
        processor,
        platform,
    ):
        old_id = topic_id_in(kafka_bootstrap, Topic.RAW)
        # Shows the live query running, before the topic goes.
        platform.publish("06000", raw_report("06000", 0))
        platform.recorded("06000", T0)
        old = platform.publish_frames(frames(registry_url, RAW_SCHEMA, "06001", 100))
        platform.archived(POSITIONS, old, topic_id=old_id)

        # A version the tables lack a field of, registered after the queries read theirs. On the
        # Clean subject too, or a processor started later would stop at its start.
        newer = with_added_field("VehiclePosition.avsc", "added_before_the_wipe")
        registry.register_schema(subjects[0], newer)
        registry.register_schema(
            subjects[1],
            with_added_field("CleanVehiclePosition.avsc", "added_before_the_wipe"),
        )
        try:
            assert newer.schema_str is not None
            new_frames = frames(registry_url, newer.schema_str, "06002", 250)
            new_id = recreate_topic(kafka_bootstrap, Topic.RAW)
            new = platform.publish_frames(new_frames)

            assert new == list(range(250))
            # Long enough for one check of the topic's id and a trigger.
            rows = platform.archived(POSITIONS, new, topic_id=new_id, seconds=90)

            assert len(rows) == 250
            assert {(row["vehicle_number"], row["undecoded_value"]) for row in rows} == {
                ("06002", None)
            }
            assert recreations_logged(processor) == [(POSITIONS, old_id, new_id)]
            # The live query reads the version it started with, and goes on across the wipe.
            [after] = frames(registry_url, RAW_SCHEMA, "06003", 1)
            platform.send(key_of("06003"), after)
            platform.recorded("06003", T0)
            assert get_from_processor(processor, "/healthz/live").status == 200
            assert fetch_logged_events(processor, "query_terminated") == []
        finally:
            for subject in subjects:
                version = registry.get_latest_version(subject).version
                assert version is not None
                registry.delete_version(subject, version)
