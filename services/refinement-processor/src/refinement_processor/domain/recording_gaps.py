"""Where the recording of the history starts, how far it reaches and where it has gaps.

Pure: no clock. Times are integer milliseconds since the Unix epoch. All of it is read from buckets
of Ingest time, each holding its first and last one, so no row is needed again once its bucket is
known (docs/adr/tech/0023-history-read-path.md, "Gaps").
"""

from collections.abc import Iterable
from dataclasses import dataclass


@dataclass(frozen=True)
class IngestBucket:
    start_ms: int
    first_ingest_ms: int
    last_ingest_ms: int


@dataclass(frozen=True)
class IngestScan:
    """What one scan of the appended rows found."""

    buckets: tuple[IngestBucket, ...]
    # The newest append time among the rows scanned; none when there was no row.
    appended_to_ms: int | None


@dataclass(frozen=True)
class RecordingGap:
    # The last data time before the gap.
    start_ms: int
    # The time data resumes.
    end_ms: int


@dataclass(frozen=True)
class HistoryGaps:
    # Both are none when nothing is recorded.
    history_start_ms: int | None
    recorded_until_ms: int | None
    gaps: tuple[RecordingGap, ...] = ()


def calculate_history_gaps(
    buckets: Iterable[IngestBucket], now_ms: int, gap_ms: int, kept_days: int
) -> HistoryGaps:
    return HistoryGaps(None, None)
