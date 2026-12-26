"""The buckets kept across scans, with a stand-in for the lake's scan that answers literal ones."""

from collections.abc import Iterable

from refinement_processor.application.read_history_gaps_service import (
    IngestBucketsState,
    read_history_gaps,
    refresh_ingest_buckets,
)
from refinement_processor.domain.recording_gaps import (
    HistoryGaps,
    IngestBucket,
    IngestScan,
    RecordingGap,
)

NOW_MS = 1_800_000_000_000


def scan(buckets: Iterable[IngestBucket], appended_to_ms: int | None = None) -> IngestScan:
    return IngestScan(tuple(buckets), appended_to_ms)


class LakeScans:
    """Answers one literal scan to each call, and keeps the append time each call named."""

    def __init__(self, scans: Iterable[IngestScan]) -> None:
        self._answers = iter(scans)
        self.asked: list[int | None] = []

    def __call__(self, appended_after_ms: int | None) -> IngestScan:
        self.asked.append(appended_after_ms)
        return next(self._answers)


def refresh(state: IngestBucketsState, *scans: IngestScan) -> list[int | None]:
    """One refresh for each scan; answers the append times the scans were asked for after."""
    lake = LakeScans(scans)
    for _ in scans:
        refresh_ingest_buckets(state, fetch_ingest_buckets=lake, now_ms=NOW_MS, kept_days=7)
    return lake.asked


def read(state: IngestBucketsState) -> HistoryGaps:
    return read_history_gaps(state, now_ms=NOW_MS, gap_ms=60_000, kept_days=7, lookahead_ms=60_000)


class TestRefreshIngestBucketsMerge:
    def test_a_late_append_to_a_known_bucket_keeps_its_first_and_last_time_and_fills_a_gap(
        self,
    ) -> None:
        state = IngestBucketsState()
        refresh(
            state,
            scan(
                [
                    IngestBucket(1_799_900_000_000, 1_799_900_001_000, 1_799_900_002_000),
                    IngestBucket(1_799_900_060_000, 1_799_900_068_000, 1_799_900_069_000),
                ]
            ),
        )

        refresh(
            state,
            scan([IngestBucket(1_799_900_060_000, 1_799_900_061_000, 1_799_900_061_500)]),
        )

        assert read(state) == HistoryGaps(1_799_900_001_000, 1_799_900_009_000, ())

    def test_a_bucket_older_than_the_kept_days_and_one_more_is_dropped(self) -> None:
        state = IngestBucketsState()

        # 8 days before now is 1,799,308,800,000.
        refresh(
            state,
            scan(
                [
                    IngestBucket(1_799_308_790_000, 1_799_308_791_000, 1_799_308_792_000),
                    IngestBucket(1_799_308_800_000, 1_799_308_801_000, 1_799_308_802_000),
                ]
            ),
        )

        # The gap the kept bucket ends at began in the dropped one, so nothing is left of it.
        assert read(state).recorded_until_ms == 1_799_308_742_000
        assert [held.start_ms for held in state.buckets()] == [1_799_308_800_000]


class TestRefreshIngestBucketsScanned:
    def test_a_refresh_asks_for_the_rows_appended_after_the_newest_scanned(self) -> None:
        state = IngestBucketsState()

        asked = refresh(
            state,
            scan([], appended_to_ms=1_799_900_005_000),
            scan([], appended_to_ms=None),
            scan([], appended_to_ms=1_799_900_004_000),
            scan([]),
        )

        assert asked == [
            None,
            1_799_900_005_000,
            1_799_900_005_000,
            1_799_900_005_000,
        ]

    def test_a_refresh_lists_the_gap_its_new_rows_end(self) -> None:
        state = IngestBucketsState()
        earlier = IngestBucket(1_799_900_000_000, 1_799_900_001_000, 1_799_900_002_000)
        later = IngestBucket(1_799_900_090_000, 1_799_900_092_000, 1_799_900_093_000)
        refresh(state, scan([earlier]))

        refresh(state, scan([later]))

        assert read(state).gaps == (RecordingGap(1_799_900_002_000, 1_799_900_092_000),)
