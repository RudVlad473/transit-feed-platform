"""ArchiveLossListener: an archive query's progress, read for the offsets its batch skipped.

The events are built by pyspark's own classes from JSON; the trimmed topic is held by the wipe
integration cases.
"""

import json

import pytest
from pyspark.sql.streaming.listener import QueryProgressEvent

from refinement_processor.adapters.outbound.query_progress.archive_progress import (
    ArchiveLossListener,
    skipped_offsets,
)
from refinement_processor.adapters.outbound.query_progress.tests.progress_json import (
    progress_json,
    source_json,
)

AT_100 = '{"hfp.vehicle-position.v1":{"0":100}}'
AT_200 = '{"hfp.vehicle-position.v1":{"0":200}}'
AT_30 = '{"hfp.vehicle-position.v1":{"0":30}}'
TWO_PARTITIONS_AT_100 = '{"hfp.vehicle-position.v1":{"0":100,"1":100}}'
TWO_PARTITIONS_AT_200 = '{"hfp.vehicle-position.v1":{"0":200,"1":200}}'


def progress(name: str, *, start: str | None, end: str, rows: int) -> QueryProgressEvent:
    return QueryProgressEvent.fromJson(
        progress_json(name=name, sources=[source_json(start=start, end=end, rows=rows)])
    )


class TestSkippedOffsets:
    @pytest.mark.parametrize(
        ("start", "end", "rows", "skipped"),
        [
            (AT_100, AT_200, 50, {0: 50}),
            (AT_100, AT_200, 100, {}),
            (AT_100, AT_100, 0, {}),
            (AT_100, AT_30, 0, {0: 70}),
            # A query's first batch has no start: Spark prints it as null, pyspark as "None".
            ("None", AT_200, 100, {}),
        ],
        ids=[
            "half of the range was trimmed",
            "every offset of the range was read",
            "an empty range",
            "the end is below the start",
            "the first batch of a query",
        ],
    )
    def test_the_offsets_of_a_range_that_no_row_came_from(
        self, start: str, end: str, rows: int, skipped: dict[int, int]
    ) -> None:
        assert skipped_offsets(start, end, rows) == skipped

    def test_a_topic_of_several_partitions_is_refused(self) -> None:
        with pytest.raises(ValueError, match="one partition"):
            skipped_offsets(TWO_PARTITIONS_AT_100, TWO_PARTITIONS_AT_200, 150)


class TestArchiveLossListener:
    @pytest.fixture
    def listener(self) -> ArchiveLossListener:
        return ArchiveLossListener({"archive-positions": "lake.history.positions"})

    @pytest.mark.parametrize(
        ("rows", "lost"),
        [(50, "50"), (99, "1")],
        ids=["half of the range was trimmed", "exactly one offset was trimmed"],
    )
    def test_a_batch_that_skipped_offsets_is_logged_with_its_table_and_count(
        self,
        listener: ArchiveLossListener,
        capsys: pytest.CaptureFixture[str],
        rows: int,
        lost: str,
    ) -> None:
        listener.onQueryProgress(progress("archive-positions", start=AT_100, end=AT_200, rows=rows))

        assert json.loads(capsys.readouterr().out) == {
            "event": "offsets_lost",
            "table": "lake.history.positions",
            "partition": "0",
            "lost": lost,
            "start_offset": AT_100,
            "end_offset": AT_200,
        }

    def test_a_batch_that_read_its_whole_range_logs_nothing(
        self, listener: ArchiveLossListener, capsys: pytest.CaptureFixture[str]
    ) -> None:
        listener.onQueryProgress(progress("archive-positions", start=AT_100, end=AT_200, rows=100))

        assert capsys.readouterr().out == ""

    def test_the_live_query_is_not_read_for_lost_offsets(
        self, listener: ArchiveLossListener, capsys: pytest.CaptureFixture[str]
    ) -> None:
        listener.onQueryProgress(progress("live-cleaning", start=AT_100, end=AT_200, rows=50))

        assert capsys.readouterr().out == ""
