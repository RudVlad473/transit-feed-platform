"""The use case: where the history starts and ends and where it has gaps.

The buckets of Ingest time are kept in the process, and a refresh reads only the rows appended since
the last one.
"""

from threading import Lock

from refinement_processor.application.ports.outbound import FetchIngestBucketsPort
from refinement_processor.domain.recording_gaps import (
    MILLISECONDS_PER_DAY,
    HistoryGaps,
    IngestBucket,
    IngestScan,
    calculate_history_gaps,
)


class IngestBucketsState:
    """The buckets scanned so far and the newest append time among their rows.

    Locked: the refresh thread writes while requests read.
    """

    def __init__(self) -> None:
        self._lock = Lock()
        self._buckets: dict[int, IngestBucket] = {}
        self._appended_to_ms: int | None = None

    def buckets(self) -> tuple[IngestBucket, ...]:
        with self._lock:
            return tuple(self._buckets.values())

    def appended_to_ms(self) -> int | None:
        with self._lock:
            return self._appended_to_ms

    def merge(self, scan: IngestScan, drop_before_ms: int) -> None:
        """Take in a scan's buckets and drop every bucket that starts before `drop_before_ms`."""
        with self._lock:
            for found in scan.buckets:
                held = self._buckets.get(found.start_ms)
                self._buckets[found.start_ms] = found if held is None else held.merged_with(found)
            for start_ms in [start for start in self._buckets if start < drop_before_ms]:
                del self._buckets[start_ms]
            appended = [
                time for time in (self._appended_to_ms, scan.appended_to_ms) if time is not None
            ]
            self._appended_to_ms = max(appended, default=None)


def refresh_ingest_buckets(
    state: IngestBucketsState,
    *,
    fetch_ingest_buckets: FetchIngestBucketsPort,
    now_ms: int,
    kept_days: int,
) -> None:
    """Merge the rows appended since the last scan; buckets a day past the kept days are dropped."""
    scan = fetch_ingest_buckets(state.appended_to_ms())
    state.merge(scan, now_ms - (kept_days + 1) * MILLISECONDS_PER_DAY)


def read_history_gaps(
    state: IngestBucketsState, *, now_ms: int, gap_ms: int, kept_days: int
) -> HistoryGaps:
    return calculate_history_gaps(state.buckets(), now_ms, gap_ms, kept_days)
