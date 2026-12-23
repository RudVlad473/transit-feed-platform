"""One turn of an archive query's supervision, and how long a failed query waits to start again.

The turns are held here and not by the integration cases, which run a real query but take minutes
per case and reach only some branches, and whose waits are too long to see.
"""

import json
from collections.abc import Callable
from datetime import timedelta
from functools import partial
from typing import NoReturn

import pytest
from pyspark.errors import StreamingQueryException
from pyspark.sql.streaming.listener import QueryProgressEvent, StreamingQueryProgress
from pyspark.sql.streaming.query import StreamingQuery

from refinement_processor.__main__ import ArchiveState, handle_archive, record_failure
from refinement_processor.adapters.outbound.iceberg.table import HistoryTableEnum
from refinement_processor.adapters.outbound.query_progress.tests.progress_json import progress_json

TOPIC = "hfp.vehicle-position.v1"
TOPIC_ID = "Xy9+Lm/4TQeR0aBcDeFgHw"
OTHER_TOPIC_ID = "q7/Zf+3kRk2mPs1vQnT8dA"

type Start = Callable[[HistoryTableEnum, str], tuple[StreamingQuery, str]]


class StreamingQueryStub(StreamingQuery):
    """A started query as the supervision reads it: running or ended, its progress and failure."""

    def __init__(
        self,
        *,
        active: bool,
        progress: StreamingQueryProgress | None = None,
        failure: StreamingQueryException | None = None,
    ) -> None:
        # pyspark's own constructor needs a handle to a JVM, which the supervision never touches.
        self._active = active
        self._progress = progress
        self._failure = failure
        self.stopped = False

    @property
    def isActive(self) -> bool:  # noqa: N802  # the name pyspark fixes
        return self._active

    @property
    def lastProgress(self) -> StreamingQueryProgress | None:  # noqa: N802  # the name pyspark fixes
        return self._progress

    def exception(self) -> StreamingQueryException | None:
        return self._failure

    def stop(self) -> None:
        self.stopped = True


def create_progress() -> StreamingQueryProgress:
    return QueryProgressEvent.fromJson(progress_json(name="archive-positions")).progress


def create_clock(seconds: float) -> Callable[[], float]:
    return lambda: seconds


def record_start(
    query: StreamingQuery,
    started: list[tuple[HistoryTableEnum, str]],
    table: HistoryTableEnum,
    topic: str,
) -> tuple[StreamingQuery, str]:
    started.append((table, topic))
    return query, TOPIC_ID


def raise_at_start(error: Exception, table: HistoryTableEnum, topic: str) -> NoReturn:
    raise error


def record_fetch(topic_id: str, asked: list[str], topic: str) -> str:
    asked.append(topic)
    return topic_id


def raise_at_fetch(error: Exception, topic: str) -> NoReturn:
    raise error


def create_start(query: StreamingQuery, started: list[tuple[HistoryTableEnum, str]]) -> Start:
    return partial(record_start, query, started)


def create_failing_start(error: Exception) -> Start:
    return partial(raise_at_start, error)


def create_fetch(topic_id: str, asked: list[str]) -> Callable[[str], str]:
    return partial(record_fetch, topic_id, asked)


def create_failing_fetch(error: Exception) -> Callable[[str], str]:
    return partial(raise_at_fetch, error)


def get_logged(capsys: pytest.CaptureFixture[str]) -> list[dict[str, str]]:
    return [json.loads(line) for line in capsys.readouterr().out.splitlines()]


@pytest.fixture
def archive() -> ArchiveState:
    return ArchiveState(HistoryTableEnum.POSITIONS, TOPIC)


class TestWithNoQuery:
    @pytest.fixture
    def archive(self, archive: ArchiveState) -> ArchiveState:
        archive.next_start = 105.0
        return archive

    @pytest.mark.parametrize(
        ("now", "starts", "topic_id", "next_id_check"),
        [
            (105.0, [(HistoryTableEnum.POSITIONS, TOPIC)], TOPIC_ID, 135.0),
            (104.9, [], "", 0.0),
        ],
        ids=["at the time its start is due", "0.1 s before the time its start is due"],
    )
    def test_the_query_is_started_from_the_time_its_start_is_due(
        self,
        archive: ArchiveState,
        now: float,
        starts: list[tuple[HistoryTableEnum, str]],
        topic_id: str,
        next_id_check: float,
    ) -> None:
        started: list[tuple[HistoryTableEnum, str]] = []
        query = StreamingQueryStub(active=True)

        handle_archive(
            archive, create_start(query, started), create_fetch(TOPIC_ID, []), create_clock(now)
        )

        assert (started, archive.topic_id, archive.next_id_check) == (
            starts,
            topic_id,
            next_id_check,
        )
        assert (archive.query is query) == bool(starts)

    def test_a_start_that_raises_is_logged_and_tried_again_5_seconds_later(
        self, archive: ArchiveState, capsys: pytest.CaptureFixture[str]
    ) -> None:
        start = create_failing_start(RuntimeError("the history store does not answer"))

        handle_archive(archive, start, create_fetch(TOPIC_ID, []), create_clock(105.0))

        assert get_logged(capsys) == [
            {
                "event": "archive_query_failed",
                "table": "lake.history.positions",
                "exception": "the history store does not answer",
            }
        ]
        assert archive.query is None
        assert archive.next_start == 110.0


class TestWithAnEndedQuery:
    @pytest.mark.parametrize(
        ("progress", "next_start", "backoff"),
        [
            (None, 140.0, timedelta(seconds=80)),
            (create_progress(), 105.0, timedelta(seconds=10)),
        ],
        ids=[
            "it made no progress, so it waits the backoff it was on",
            "it made progress, so it waits the first backoff",
        ],
    )
    def test_the_failure_is_logged_and_the_query_waits_its_backoff(
        self,
        archive: ArchiveState,
        capsys: pytest.CaptureFixture[str],
        progress: StreamingQueryProgress | None,
        next_start: float,
        backoff: timedelta,
    ) -> None:
        archive.backoff = timedelta(seconds=40)
        archive.query = StreamingQueryStub(
            active=False,
            progress=progress,
            failure=StreamingQueryException(message="the sink refused the batch"),
        )
        started: list[tuple[HistoryTableEnum, str]] = []

        handle_archive(
            archive,
            create_start(StreamingQueryStub(active=True), started),
            create_fetch(TOPIC_ID, []),
            create_clock(100.0),
        )

        assert get_logged(capsys) == [
            {
                "event": "archive_query_failed",
                "table": "lake.history.positions",
                "exception": "the sink refused the batch",
            }
        ]
        assert (started, archive.query is None, archive.next_start, archive.backoff) == (
            [],
            True,
            next_start,
            backoff,
        )


class TestWithARunningQuery:
    @pytest.fixture
    def query(self, archive: ArchiveState) -> StreamingQueryStub:
        query = StreamingQueryStub(active=True)
        archive.query = query
        archive.topic_id = TOPIC_ID
        archive.next_id_check = 130.0
        return query

    @pytest.mark.parametrize(
        ("now", "asked", "next_id_check"),
        [(129.9, [], 130.0), (130.0, [TOPIC], 160.0)],
        ids=["0.1 s before the check is due", "at the time the check is due"],
    )
    def test_the_topic_id_is_read_from_the_time_the_check_is_due(
        self,
        archive: ArchiveState,
        query: StreamingQueryStub,
        capsys: pytest.CaptureFixture[str],
        now: float,
        asked: list[str],
        next_id_check: float,
    ) -> None:
        read: list[str] = []
        started: list[tuple[HistoryTableEnum, str]] = []

        handle_archive(
            archive, create_start(query, started), create_fetch(TOPIC_ID, read), create_clock(now)
        )

        assert (read, archive.next_id_check, started) == (asked, next_id_check, [])
        assert (archive.query is query, query.stopped, get_logged(capsys)) == (True, False, [])

    def test_a_topic_with_a_new_id_has_its_query_stopped_and_cleared(
        self, archive: ArchiveState, query: StreamingQueryStub, capsys: pytest.CaptureFixture[str]
    ) -> None:
        handle_archive(
            archive, create_start(query, []), create_fetch(OTHER_TOPIC_ID, []), create_clock(130.0)
        )

        assert (archive.query, query.stopped, archive.next_id_check) == (None, True, 160.0)
        assert get_logged(capsys) == []

    def test_an_id_that_cannot_be_read_is_logged_and_the_query_keeps_running(
        self, archive: ArchiveState, query: StreamingQueryStub, capsys: pytest.CaptureFixture[str]
    ) -> None:
        fetch_topic_id = create_failing_fetch(
            LookupError("Kafka answered with no description of the topic hfp.vehicle-position.v1")
        )

        handle_archive(archive, create_start(query, []), fetch_topic_id, create_clock(130.0))

        assert get_logged(capsys) == [
            {
                "event": "topic_id_check_failed",
                "table": "lake.history.positions",
                "exception": "Kafka answered with no description of the topic "
                "hfp.vehicle-position.v1",
            }
        ]
        assert (archive.query is query, query.stopped, archive.next_id_check) == (
            True,
            False,
            160.0,
        )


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
