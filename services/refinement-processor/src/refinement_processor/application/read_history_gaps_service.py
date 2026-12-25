"""The use case: where the history starts and ends and where it has gaps.

The buckets of Ingest time are kept in the process and only the rows appended since the last scan
are read again.
"""

from refinement_processor.application.ports.outbound import FetchIngestBucketsPort
from refinement_processor.domain.recording_gaps import HistoryGaps, IngestBucket


class IngestBucketsState:
    def buckets(self) -> tuple[IngestBucket, ...]:
        return ()


def refresh_ingest_buckets(
    state: IngestBucketsState,
    *,
    fetch_ingest_buckets: FetchIngestBucketsPort,
    now_ms: int,
    kept_days: int,
) -> None:
    pass


def read_history_gaps(
    state: IngestBucketsState, *, now_ms: int, gap_ms: int, kept_days: int
) -> HistoryGaps:
    return HistoryGaps(None, None)
