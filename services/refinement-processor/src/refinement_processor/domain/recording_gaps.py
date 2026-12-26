"""Where the recording of the history starts, how far it reaches and where it has gaps.

Pure: no clock. Times are integer milliseconds since the Unix epoch. All of it is read from buckets
of Ingest time, each holding its first and last one, so no row is needed again once its bucket is
known (docs/adr/tech/0023-history-read-path.md, "Gaps").
"""

from collections.abc import Iterable
from dataclasses import dataclass
from itertools import pairwise

from refinement_processor.domain.cleaning_rules import MILLISECONDS_PER_SECOND

# The width of a bucket. Only a stretch between two buckets is looked at, so the gap limit must be
# longer than this.
INGEST_BUCKET_MS = 10_000
MILLISECONDS_PER_DAY = 86_400 * MILLISECONDS_PER_SECOND


@dataclass(frozen=True, order=True)
class IngestBucket:
    """The first and last Ingest time seen in one stretch of time; buckets order by their start."""

    start_ms: int
    first_ingest_ms: int
    last_ingest_ms: int

    def merged_with(self, other: "IngestBucket") -> "IngestBucket":
        """The same bucket after a later scan found more of its rows."""
        return IngestBucket(
            self.start_ms,
            min(self.first_ingest_ms, other.first_ingest_ms),
            max(self.last_ingest_ms, other.last_ingest_ms),
        )


@dataclass(frozen=True)
class IngestScan:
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
    # The newest moment whose read window is all recorded, not the newest Ingest time recorded.
    recorded_until_ms: int | None
    gaps: tuple[RecordingGap, ...] = ()


def calculate_history_gaps(
    buckets: Iterable[IngestBucket], now_ms: int, gap_ms: int, kept_days: int, lookahead_ms: int
) -> HistoryGaps:
    """The history's bounds and gaps as of `now_ms`.

    The history starts at the first report, or `kept_days` before now when that report is older. A
    gap is a stretch longer than `gap_ms` with no ingested report; one that began before the
    history's start is cut at it.

    `recorded_until_ms` is `lookahead_ms` before the newest Ingest time recorded: the picture at a
    moment reads the reports ingested up to that long after it, so a later moment would be answered
    without some of them.
    """
    ordered = sorted(buckets)
    if not ordered:
        return HistoryGaps(None, None)
    history_start_ms = max(ordered[0].first_ingest_ms, now_ms - kept_days * MILLISECONDS_PER_DAY)
    gaps = tuple(
        RecordingGap(max(before.last_ingest_ms, history_start_ms), after.first_ingest_ms)
        for before, after in pairwise(ordered)
        if after.first_ingest_ms - before.last_ingest_ms > gap_ms
        and after.first_ingest_ms > history_start_ms
    )
    return HistoryGaps(history_start_ms, ordered[-1].last_ingest_ms - lookahead_ms, gaps)
