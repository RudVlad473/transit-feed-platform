"""Each streaming query's progress, logged once a minute as where its batches' time went.

A window holds the batches triggered in one clock minute and is written when the query's first
batch of a later minute arrives, so an idle query's last window waits for its next batch and the
window open at a stop is not written. The line holds the mean per batch of each phase Spark times
and, for a query with state, what its store does and holds: a slow-down with uptime is read from
which of them grows. It also holds how far behind Kafka's end the query was, as of the window's
last batch that reported it (`offsets_behind`).
"""

from collections.abc import Sequence
from dataclasses import dataclass, field
from datetime import datetime

from pyspark.sql.streaming.listener import StateOperatorProgress, StreamingQueryProgress

from refinement_processor.adapters.outbound.query_progress.offsets_behind import (
    read_offsets_behind,
)
from refinement_processor.log import LogEvent
from service_observability.log_line import log_event

_TRIGGER_EXECUTION = "triggerExecution"
_PHASES = {
    "latestOffset": "latest_offset_ms",
    "getBatch": "get_batch_ms",
    "queryPlanning": "query_planning_ms",
    "addBatch": "add_batch_ms",
    "walCommit": "wal_commit_ms",
    "commitOffsets": "commit_offsets_ms",
    _TRIGGER_EXECUTION: "trigger_execution_ms",
}
# A RocksDB store's metrics of what a batch cost, logged as the mean per batch.
_STORE_COSTS = {
    "rocksdbCommitCheckpointLatency": "rocksdb_commit_checkpoint_ms",
    "rocksdbCommitFlushLatency": "rocksdb_commit_flush_ms",
    "rocksdbCommitCompactLatency": "rocksdb_commit_compact_ms",
    "rocksdbCommitFileSyncLatencyMs": "rocksdb_commit_file_sync_ms",
    "rocksdbFilesCopied": "rocksdb_files_copied",
    "rocksdbBytesCopied": "rocksdb_bytes_copied",
}
# Its metrics of what it holds, logged as of the window's last batch.
_STORE_SIZES = {
    "rocksdbSstFileSize": "rocksdb_sst_file_bytes",
    "rocksdbPinnedBlocksMemoryUsage": "rocksdb_pinned_blocks_bytes",
}


def _sum_reported(operators: Sequence[StateOperatorProgress], metric: str) -> int | None:
    """The metric summed over the operators that report it; None when none does."""
    reported = [
        int(operator.customMetrics[metric])
        for operator in operators
        if metric in operator.customMetrics
    ]
    return sum(reported) if reported else None


def _minute(moment: datetime) -> datetime:
    return moment.replace(second=0, microsecond=0)


@dataclass
class _Window:
    """The batches of one query since the window opened.

    A quantity no batch reported has no entry; one that only some reported counts 0 for the
    others, since every mean is over all batches.
    """

    start: str
    started_at: datetime
    first_batch: int
    last_batch: int = 0
    batches: int = 0
    input_rows: int = 0
    totals: dict[str, int] = field(default_factory=dict)
    sizes: dict[str, int] = field(default_factory=dict)
    max_trigger_execution: int | None = None

    def add(self, progress: StreamingQueryProgress) -> None:
        self.batches += 1
        self.last_batch = progress.batchId
        self.input_rows += progress.numInputRows
        for phase, name in _PHASES.items():
            if phase in progress.durationMs:
                self._add_total(name, progress.durationMs[phase])
        trigger_execution = progress.durationMs.get(_TRIGGER_EXECUTION)
        if trigger_execution is not None:
            self.max_trigger_execution = max(trigger_execution, self.max_trigger_execution or 0)
        if progress.stateOperators:
            self._add_state(progress.stateOperators)
        offsets_behind = read_offsets_behind(progress)
        if offsets_behind is not None:
            self.sizes["offsets_behind_latest"] = offsets_behind

    def _add_total(self, name: str, value: int) -> None:
        self.totals[name] = self.totals.get(name, 0) + value

    def _add_state(self, operators: Sequence[StateOperatorProgress]) -> None:
        self._add_total("state_commit_ms", sum(operator.commitTimeMs for operator in operators))
        self.sizes["state_rows"] = sum(operator.numRowsTotal for operator in operators)
        self.sizes["state_memory_bytes"] = sum(operator.memoryUsedBytes for operator in operators)
        for metric, name in _STORE_COSTS.items():
            cost = _sum_reported(operators, metric)
            if cost is not None:
                self._add_total(name, cost)
        for metric, name in _STORE_SIZES.items():
            size = _sum_reported(operators, metric)
            if size is not None:
                self.sizes[name] = size

    def fields(self, log_started: datetime) -> dict[str, str]:
        fields = {
            "window_start": self.start,
            "uptime_seconds": str(int((self.started_at - log_started).total_seconds())),
            "batches": str(self.batches),
            "first_batch": str(self.first_batch),
            "last_batch": str(self.last_batch),
            "input_rows": str(self.input_rows),
        }
        fields.update({name: f"{total / self.batches:.1f}" for name, total in self.totals.items()})
        if self.max_trigger_execution is not None:
            fields["max_trigger_execution_ms"] = str(self.max_trigger_execution)
        fields.update({name: str(size) for name, size in self.sizes.items()})
        return fields


class QueryProgressLog:
    """Uptime in each line counts from `started`."""

    def __init__(self, started: datetime) -> None:
        self._started = started
        # No lock: Spark 4.1.4 delivers progress events one at a time, from its listener bus.
        self._windows: dict[str, _Window] = {}

    def record(self, progress: StreamingQueryProgress) -> None:
        query = str(progress.name)
        triggered_at = datetime.fromisoformat(progress.timestamp)
        window = self._windows.get(query)
        # Not a span of 60 s: the archive queries trigger once a minute, so a few milliseconds
        # would decide whether a window held one batch or two.
        if window is not None and _minute(triggered_at) > _minute(window.started_at):
            log_event(LogEvent.QUERY_PROGRESS, query=query, **window.fields(self._started))
            window = None
        if window is None:
            window = _Window(progress.timestamp, triggered_at, progress.batchId)
            self._windows[query] = window
        window.add(progress)
