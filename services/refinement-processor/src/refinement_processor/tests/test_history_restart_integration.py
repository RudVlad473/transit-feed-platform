"""The built image killed and started again while it archives: no duplicate, no gap (HIST-05).

Both cases keep the archive queries' checkpoints in a directory of the test's own, so a case can
change them while the processor is stopped. Each starts a processor of its own on topics created
again, and the fixtures and the `Platform` helper are in conftest.py.
"""

import subprocess
from collections.abc import Iterator
from pathlib import Path

import pytest
from testcontainers.core.container import DockerContainer
from testcontainers.core.labels import LABEL_SESSION_ID, SESSION_ID
from testcontainers.core.network import Network

from refinement_processor.tests.conftest import (
    RAW_SCHEMA,
    STARTUP_TIMEOUT_SECONDS,
    TIMEOUT_SECONDS,
    Platform,
    frames,
    running_processor,
    topic_id_in,
)
from refinement_processor.tests.topic import Topic

# Over the default limit: a case waits for the JVM of a restarted processor and for the reader's
# own. The longer case took 111 s (2026-12-15); a loaded host takes longer.
pytestmark = [pytest.mark.integration, pytest.mark.enable_socket, pytest.mark.timeout(900)]

POSITIONS = "lake.history.positions"
# Where the processor's checkpoint directory is mounted in the container the helper starts.
MOUNTED = "/archive"
PROCESSOR_UID = "10001:10001"


@pytest.fixture
def checkpoints(tmp_path: Path) -> Iterator[Path]:
    """An empty directory for the archive checkpoints, gone when the case is over."""
    directory = tmp_path / "archive"
    directory.mkdir()
    # The processor's uid is not the test's, and has to write into it.
    directory.chmod(0o777)
    try:
        yield directory
    finally:
        # What the processor wrote belongs to its uid, which the test's user cannot remove.
        run_as_processor(directory, f"find {MOUNTED} -mindepth 1 -delete")
        directory.rmdir()


def run_as_processor(checkpoints: Path, script: str) -> str:
    """Run `script` as the processor's uid, with `checkpoints` mounted at MOUNTED; its output."""
    command = ["docker", "run", "--rm", "--pull=never", "--user", PROCESSOR_UID]
    # Ryuk removes the container with the session's others if this process dies.
    command += ["--label", f"{LABEL_SESSION_ID}={SESSION_ID}"]
    command += ["--volume", f"{checkpoints}:{MOUNTED}", "--entrypoint", "sh"]
    command += ["refinement-processor:dev", "-c", script]
    done = subprocess.run(  # noqa: S603  # a fixed command and a script of this module
        command, capture_output=True, text=True, check=True, timeout=TIMEOUT_SECONDS
    )
    return done.stdout.strip()


def remove_newest_commit(checkpoints: Path) -> int:
    """Remove the commit file of the positions query's newest batch; answers the batch's number.

    Without it the processor finds the batch planned and not committed, and runs it again.
    """
    commits = f"{MOUNTED}/positions/*/commits"
    newest = run_as_processor(checkpoints, f"ls {commits} | grep -E '^[0-9]+$' | sort -n | tail -1")
    # `rm` without -f fails for a file that is not there, so no removal is never taken for one.
    run_as_processor(checkpoints, f"rm {commits}/{newest} && rm -f {commits}/.{newest}.crc")
    return int(newest)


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
