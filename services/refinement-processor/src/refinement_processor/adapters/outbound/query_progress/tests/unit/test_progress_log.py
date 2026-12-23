"""QueryProgressLog: each query's progress, written as one line per window of batches.

The progress is built by pyspark's own classes from JSON; no running query reports to these cases.
"""

import json
from collections.abc import Mapping, Sequence
from datetime import UTC, datetime
from typing import Any

import pytest
from pyspark.sql.streaming.listener import QueryProgressEvent, StreamingQueryProgress

from refinement_processor.adapters.outbound.query_progress.progress_log import QueryProgressLog
from refinement_processor.adapters.outbound.query_progress.tests.progress_json import (
    progress_json,
    source_json,
    state_operator_json,
)


def progress(
    timestamp: str,
    *,
    name: str = "live-cleaning",
    batch_id: int = 0,
    input_rows: int = 0,
    duration_ms: Mapping[str, int] | None = None,
    state_operators: Sequence[Mapping[str, Any]] = (),
    sources: Sequence[Mapping[str, Any]] = (),
) -> StreamingQueryProgress:
    return QueryProgressEvent.fromJson(
        progress_json(
            name=name,
            timestamp=timestamp,
            batch_id=batch_id,
            input_rows=input_rows,
            duration_ms=duration_ms,
            state_operators=state_operators,
            sources=sources,
        )
    ).progress


@pytest.fixture
def progress_log() -> QueryProgressLog:
    return QueryProgressLog(datetime(2026, 12, 21, 12, 0, tzinfo=UTC))


class TestQueryProgressLogWindows:
    def test_a_window_is_not_written_for_a_batch_a_millisecond_short_of_a_minute(
        self, progress_log: QueryProgressLog, capsys: pytest.CaptureFixture[str]
    ) -> None:
        progress_log.record(progress("2026-12-21T12:10:00.000Z"))

        progress_log.record(progress("2026-12-21T12:10:59.999Z"))

        assert capsys.readouterr().out == ""

    def test_a_window_is_written_without_the_batch_that_comes_a_minute_after_its_start(
        self, progress_log: QueryProgressLog, capsys: pytest.CaptureFixture[str]
    ) -> None:
        progress_log.record(progress("2026-12-21T12:10:00.000Z", batch_id=7))

        progress_log.record(progress("2026-12-21T12:11:00.000Z", batch_id=8))

        line = json.loads(capsys.readouterr().out)
        assert (line["batches"], line["first_batch"], line["last_batch"]) == ("1", "7", "7")

    def test_a_window_is_written_when_the_clock_minute_turns_however_late_it_opened(
        self, progress_log: QueryProgressLog, capsys: pytest.CaptureFixture[str]
    ) -> None:
        # The archive queries trigger once a minute, a few milliseconds either side of 60 s apart.
        progress_log.record(progress("2026-12-21T12:10:00.500Z", batch_id=7))

        progress_log.record(progress("2026-12-21T12:11:00.499Z", batch_id=8))

        line = json.loads(capsys.readouterr().out)
        assert (line["batches"], line["first_batch"]) == ("1", "7")

    def test_the_batch_that_closes_a_window_opens_the_next_one(
        self, progress_log: QueryProgressLog, capsys: pytest.CaptureFixture[str]
    ) -> None:
        progress_log.record(progress("2026-12-21T12:10:00.000Z", batch_id=7))
        progress_log.record(progress("2026-12-21T12:11:00.000Z", batch_id=8))
        capsys.readouterr()

        progress_log.record(progress("2026-12-21T12:12:00.000Z", batch_id=9))

        line = json.loads(capsys.readouterr().out)
        assert (line["window_start"], line["first_batch"]) == ("2026-12-21T12:11:00.000Z", "8")

    def test_a_query_writes_only_its_own_window(
        self, progress_log: QueryProgressLog, capsys: pytest.CaptureFixture[str]
    ) -> None:
        progress_log.record(progress("2026-12-21T12:10:00.000Z"))
        progress_log.record(progress("2026-12-21T12:10:30.000Z", name="archive-positions"))

        progress_log.record(progress("2026-12-21T12:11:00.000Z"))

        line = json.loads(capsys.readouterr().out)
        assert (line["query"], line["batches"]) == ("live-cleaning", "1")


class TestQueryProgressLogLine:
    def test_a_line_of_a_query_with_state_holds_its_phases_and_what_its_store_holds(
        self, progress_log: QueryProgressLog, capsys: pytest.CaptureFixture[str]
    ) -> None:
        progress_log.record(
            progress(
                "2026-12-21T12:10:00.000Z",
                batch_id=7,
                input_rows=10000,
                duration_ms={
                    "latestOffset": 4,
                    "getBatch": 1,
                    "queryPlanning": 40,
                    "addBatch": 3000,
                    "walCommit": 60,
                    "commitOffsets": 50,
                    "triggerExecution": 3200,
                },
                state_operators=[
                    state_operator_json(
                        commit_ms=400,
                        rows=1500,
                        memory_bytes=9000000,
                        custom_metrics={
                            "rocksdbCommitCheckpointLatency": 100,
                            "rocksdbCommitFlushLatency": 30,
                            "rocksdbCommitCompactLatency": 0,
                            "rocksdbCommitFileSyncLatencyMs": 200,
                            "rocksdbFilesCopied": 4,
                            "rocksdbBytesCopied": 40000,
                            "rocksdbSstFileSize": 500000,
                            "rocksdbPinnedBlocksMemoryUsage": 70000,
                        },
                    )
                ],
            )
        )
        progress_log.record(
            progress(
                "2026-12-21T12:10:30.000Z",
                batch_id=8,
                input_rows=8000,
                duration_ms={
                    "latestOffset": 5,
                    "getBatch": 2,
                    "queryPlanning": 41,
                    "addBatch": 4001,
                    "walCommit": 70,
                    "commitOffsets": 52,
                    "triggerExecution": 4300,
                },
                state_operators=[
                    state_operator_json(
                        commit_ms=600,
                        rows=1600,
                        memory_bytes=9500000,
                        custom_metrics={
                            "rocksdbCommitCheckpointLatency": 120,
                            "rocksdbCommitFlushLatency": 31,
                            "rocksdbCommitCompactLatency": 0,
                            "rocksdbCommitFileSyncLatencyMs": 260,
                            "rocksdbFilesCopied": 6,
                            "rocksdbBytesCopied": 60000,
                            "rocksdbSstFileSize": 520000,
                            "rocksdbPinnedBlocksMemoryUsage": 72000,
                        },
                    )
                ],
            )
        )

        progress_log.record(progress("2026-12-21T12:11:00.000Z", batch_id=9))

        assert json.loads(capsys.readouterr().out) == {
            "event": "query_progress",
            "query": "live-cleaning",
            "window_start": "2026-12-21T12:10:00.000Z",
            "uptime_seconds": "600",
            "batches": "2",
            "first_batch": "7",
            "last_batch": "8",
            "input_rows": "18000",
            "latest_offset_ms": "4.5",
            "get_batch_ms": "1.5",
            "query_planning_ms": "40.5",
            "add_batch_ms": "3500.5",
            "wal_commit_ms": "65.0",
            "commit_offsets_ms": "51.0",
            "trigger_execution_ms": "3750.0",
            "max_trigger_execution_ms": "4300",
            "state_commit_ms": "500.0",
            "state_rows": "1600",
            "state_memory_bytes": "9500000",
            "rocksdb_commit_checkpoint_ms": "110.0",
            "rocksdb_commit_flush_ms": "30.5",
            "rocksdb_commit_compact_ms": "0.0",
            "rocksdb_commit_file_sync_ms": "230.0",
            "rocksdb_files_copied": "5.0",
            "rocksdb_bytes_copied": "50000.0",
            "rocksdb_sst_file_bytes": "520000",
            "rocksdb_pinned_blocks_bytes": "72000",
        }

    def test_sizes_are_the_last_batchs_and_the_maximum_is_the_slowest_batchs(
        self, progress_log: QueryProgressLog, capsys: pytest.CaptureFixture[str]
    ) -> None:
        for timestamp, trigger_ms, rows, sst_bytes in (
            ("2026-12-21T12:10:00.000Z", 4300, 1600, 520000),
            ("2026-12-21T12:10:30.000Z", 3200, 1500, 500000),
        ):
            operator = state_operator_json(
                commit_ms=1,
                rows=rows,
                memory_bytes=rows,
                custom_metrics={"rocksdbSstFileSize": sst_bytes},
            )
            progress_log.record(
                progress(
                    timestamp,
                    duration_ms={"triggerExecution": trigger_ms},
                    state_operators=[operator],
                )
            )

        progress_log.record(progress("2026-12-21T12:11:00.000Z"))

        line = json.loads(capsys.readouterr().out)
        assert (
            line["max_trigger_execution_ms"],
            line["state_rows"],
            line["state_memory_bytes"],
            line["rocksdb_sst_file_bytes"],
        ) == ("4300", "1500", "1500", "500000")

    def test_a_line_holds_how_far_behind_the_windows_last_batch_left_the_query(
        self, progress_log: QueryProgressLog, capsys: pytest.CaptureFixture[str]
    ) -> None:
        for timestamp, behind in (
            ("2026-12-21T12:10:00.000Z", "15000"),
            ("2026-12-21T12:10:30.000Z", "5000"),
        ):
            source = source_json(
                start=None, end="{}", rows=0, metrics={"maxOffsetsBehindLatest": behind}
            )
            progress_log.record(progress(timestamp, sources=[source]))

        progress_log.record(progress("2026-12-21T12:11:00.000Z"))

        line = json.loads(capsys.readouterr().out)
        assert line["offsets_behind_latest"] == "5000"

    def test_a_line_of_a_query_without_state_holds_no_state_field(
        self, progress_log: QueryProgressLog, capsys: pytest.CaptureFixture[str]
    ) -> None:
        progress_log.record(
            progress(
                "2026-12-21T12:10:00.000Z",
                name="archive-positions",
                batch_id=41,
                input_rows=3000,
                duration_ms={
                    "latestOffset": 3,
                    "getBatch": 0,
                    "queryPlanning": 20,
                    "addBatch": 7000,
                    "walCommit": 50,
                    "commitOffsets": 40,
                    "triggerExecution": 7200,
                },
            )
        )

        progress_log.record(
            progress("2026-12-21T12:11:00.000Z", name="archive-positions", batch_id=42)
        )

        assert json.loads(capsys.readouterr().out) == {
            "event": "query_progress",
            "query": "archive-positions",
            "window_start": "2026-12-21T12:10:00.000Z",
            "uptime_seconds": "600",
            "batches": "1",
            "first_batch": "41",
            "last_batch": "41",
            "input_rows": "3000",
            "latest_offset_ms": "3.0",
            "get_batch_ms": "0.0",
            "query_planning_ms": "20.0",
            "add_batch_ms": "7000.0",
            "wal_commit_ms": "50.0",
            "commit_offsets_ms": "40.0",
            "trigger_execution_ms": "7200.0",
            "max_trigger_execution_ms": "7200",
        }

    def test_a_phase_counts_as_zero_for_a_batch_that_did_not_report_it(
        self, progress_log: QueryProgressLog, capsys: pytest.CaptureFixture[str]
    ) -> None:
        progress_log.record(
            progress(
                "2026-12-21T12:10:00.000Z",
                batch_id=1,
                duration_ms={"latestOffset": 2, "triggerExecution": 10},
            )
        )
        progress_log.record(
            progress(
                "2026-12-21T12:10:30.000Z",
                batch_id=2,
                duration_ms={"latestOffset": 4, "walCommit": 70, "triggerExecution": 100},
            )
        )

        progress_log.record(progress("2026-12-21T12:11:00.000Z", batch_id=3))

        assert json.loads(capsys.readouterr().out) == {
            "event": "query_progress",
            "query": "live-cleaning",
            "window_start": "2026-12-21T12:10:00.000Z",
            "uptime_seconds": "600",
            "batches": "2",
            "first_batch": "1",
            "last_batch": "2",
            "input_rows": "0",
            "latest_offset_ms": "3.0",
            "wal_commit_ms": "35.0",
            "trigger_execution_ms": "55.0",
            "max_trigger_execution_ms": "100",
        }

    def test_a_line_adds_up_the_state_operators_of_a_batch(
        self, progress_log: QueryProgressLog, capsys: pytest.CaptureFixture[str]
    ) -> None:
        progress_log.record(
            progress(
                "2026-12-21T12:10:00.000Z",
                batch_id=7,
                duration_ms={"triggerExecution": 10},
                state_operators=[
                    state_operator_json(
                        commit_ms=100,
                        rows=10,
                        memory_bytes=1000,
                        custom_metrics={"rocksdbSstFileSize": 300},
                    ),
                    state_operator_json(
                        commit_ms=50,
                        rows=5,
                        memory_bytes=500,
                        custom_metrics={"rocksdbSstFileSize": 200, "rocksdbFilesCopied": 2},
                    ),
                ],
            )
        )

        progress_log.record(progress("2026-12-21T12:11:00.000Z", batch_id=8))

        assert json.loads(capsys.readouterr().out) == {
            "event": "query_progress",
            "query": "live-cleaning",
            "window_start": "2026-12-21T12:10:00.000Z",
            "uptime_seconds": "600",
            "batches": "1",
            "first_batch": "7",
            "last_batch": "7",
            "input_rows": "0",
            "trigger_execution_ms": "10.0",
            "max_trigger_execution_ms": "10",
            "state_commit_ms": "150.0",
            "state_rows": "15",
            "state_memory_bytes": "1500",
            "rocksdb_sst_file_bytes": "500",
            "rocksdb_files_copied": "2.0",
        }
