"""How long an archive query that did not start, or ended, waits to be started again.

The waits are too long for the integration cases to see.
"""

import pytest

from refinement_processor.__main__ import ArchiveState, record_failure
from refinement_processor.adapters.outbound.iceberg_table import HistoryTableEnum


@pytest.fixture
def archive() -> ArchiveState:
    return ArchiveState(HistoryTableEnum.POSITIONS, "hfp.vehicle-position.v1")


def test_the_wait_after_each_failure_doubles_from_5_seconds_up_to_300(
    archive: ArchiveState,
) -> None:
    waits = []

    for _ in range(9):
        record_failure(archive, "the history store does not answer", 0.0)
        waits.append(archive.next_start)

    assert waits == [5.0, 10.0, 20.0, 40.0, 80.0, 160.0, 300.0, 300.0, 300.0]


def test_a_query_that_made_progress_waits_the_first_backoff_again(archive: ArchiveState) -> None:
    for _ in range(4):
        record_failure(archive, "the history store does not answer", 0.0)

    record_failure(archive, "the query ended", 100.0, made_progress=True)

    assert archive.next_start == 105.0
