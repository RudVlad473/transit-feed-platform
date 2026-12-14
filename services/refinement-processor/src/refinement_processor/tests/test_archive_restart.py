"""When an archive query that did not start, or ended, is started again.

The waits are too long for the integration cases to see, so the supervision is run here against a
clock of the test's own.
"""

from dataclasses import dataclass
from itertools import pairwise
from typing import cast

import pytest
from pyspark.sql.streaming.query import StreamingQuery

from refinement_processor.__main__ import ArchiveState, handle_archive
from refinement_processor.adapters.outbound.iceberg_table import HistoryTableEnum


@dataclass
class QueryStub:
    """A query as the supervision reads it."""

    isActive: bool = True  # noqa: N815  # the name pyspark fixes
    lastProgress: object = None  # noqa: N815  # the name pyspark fixes

    def exception(self) -> None:
        return None


def seconds_of_starts(archive: ArchiveState, until: int, query: QueryStub | None) -> list[int]:
    """The seconds at which a start was tried, one turn a second; with no `query`, each fails."""
    starts: list[int] = []
    now = 0

    def clock() -> float:
        return float(now)

    def start(table: HistoryTableEnum, topic: str) -> StreamingQuery:
        starts.append(now)
        if query is None:
            raise ConnectionError("the history store does not answer")
        return cast("StreamingQuery", query)

    while now <= until:
        handle_archive(archive, start, clock)
        now += 1
    return starts


def test_the_wait_between_starts_that_fail_doubles_from_5_seconds_up_to_300() -> None:
    archive = ArchiveState(HistoryTableEnum.POSITIONS, "hfp.vehicle-position.v1")

    starts = seconds_of_starts(archive, 920, None)

    waits = [later - earlier for earlier, later in pairwise(starts)]
    assert waits == [5, 10, 20, 40, 80, 160, 300, 300]


@pytest.mark.parametrize(
    ("progress", "next_start"),
    [({"batchId": 0}, 105.0), (None, 180.0)],
    ids=["a query that made progress waits 5 s", "one that made none waits 80 s"],
)
def test_an_ended_query_is_due_after_the_backoff_its_progress_leaves(
    progress: object, next_start: float
) -> None:
    archive = ArchiveState(HistoryTableEnum.POSITIONS, "hfp.vehicle-position.v1")
    # Starts fail at seconds 0, 5, 15 and 35, so the next is at 75, and it succeeds.
    seconds_of_starts(archive, 35, None)
    query = QueryStub()
    seconds_of_starts(archive, 75, query)
    query.isActive, query.lastProgress = False, progress

    handle_archive(archive, lambda table, topic: cast("StreamingQuery", query), lambda: 100.0)

    assert (archive.query, archive.next_start) == (None, next_start)
