"""The built image killed and started again while it archives: no duplicate, no gap (HIST-05).

Both cases keep the archive queries' checkpoints in a directory of the test's own, so a case can
change them while the processor is stopped. Each starts a processor of its own on topics created
again, and the fixtures and the `Platform` helper are in conftest.py.
"""

from pathlib import Path

import pytest
from testcontainers.core.container import DockerContainer
from testcontainers.core.network import Network

from refinement_processor.tests.conftest import (
    RAW_SCHEMA,
    STARTUP_TIMEOUT_SECONDS,
    Platform,
    frames,
    remove_newest_commit,
    running_processor,
    topic_id_in,
)
from refinement_processor.tests.topic import Topic

# Over the default limit: a case waits for the JVM of a restarted processor and for the reader's
# own. The longer case took 111 s (2026-12-15); a loaded host takes longer.
pytestmark = [pytest.mark.integration, pytest.mark.enable_socket, pytest.mark.timeout(900)]

POSITIONS = "lake.history.positions"


def offsets_archived(platform: Platform, topic_id: str) -> list[int]:
    """The offset of every row the positions table holds for the topic, in order."""
    rows = platform.history_rows(POSITIONS)
    ours = (row for row in rows if row["kafka_topic_id"] == topic_id)
    return sorted(int(str(row["kafka_offset"])) for row in ours)


def test_a_processor_killed_while_it_archives_and_started_again_holds_every_record_once(
    container_network: Network,
    kafka_bootstrap: str,
    registry_url: str,
    history_store: DockerContainer,
    checkpoints: Path,
) -> None:
    with running_processor(container_network, kafka_bootstrap, registry_url, checkpoints) as (
        _,
        platform,
    ):
        topic_id = topic_id_in(kafka_bootstrap, Topic.RAW)
        first = platform.publish_frames(frames(registry_url, RAW_SCHEMA, "07001", 100))
        platform.archived(POSITIONS, first, topic_id=topic_id)

        second = platform.publish_frames(frames(registry_url, RAW_SCHEMA, "07002", 100))
        platform.kill_processor()
        third = platform.publish_frames(frames(registry_url, RAW_SCHEMA, "07003", 100))
        platform.archived(POSITIONS, third, topic_id=topic_id, seconds=STARTUP_TIMEOUT_SECONDS)

        assert [*first, *second, *third] == list(range(300))
        assert offsets_archived(platform, topic_id) == list(range(300))


def test_a_batch_run_again_from_a_commit_file_that_is_gone_adds_no_row(
    container_network: Network,
    kafka_bootstrap: str,
    registry_url: str,
    history_store: DockerContainer,
    checkpoints: Path,
) -> None:
    with running_processor(container_network, kafka_bootstrap, registry_url, checkpoints) as (
        processor,
        platform,
    ):
        topic_id = topic_id_in(kafka_bootstrap, Topic.RAW)
        first = platform.publish_frames(frames(registry_url, RAW_SCHEMA, "07011", 100))
        platform.archived(POSITIONS, first, topic_id=topic_id)
        second = platform.publish_frames(frames(registry_url, RAW_SCHEMA, "07012", 100))
        platform.archived(POSITIONS, second, topic_id=topic_id)

        processor.get_wrapped_container().stop(timeout=60)
        remove_newest_commit(checkpoints)
        processor.get_wrapped_container().start()
        third = platform.publish_frames(frames(registry_url, RAW_SCHEMA, "07013", 100))
        platform.archived(POSITIONS, third, topic_id=topic_id, seconds=STARTUP_TIMEOUT_SECONDS)

        assert [*first, *second, *third] == list(range(300))
        assert offsets_archived(platform, topic_id) == list(range(300))
