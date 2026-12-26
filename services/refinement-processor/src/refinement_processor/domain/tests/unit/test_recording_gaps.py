"""The gap rule over literal buckets of Ingest time."""

import pytest

from refinement_processor.domain.recording_gaps import (
    HistoryGaps,
    IngestBucket,
    RecordingGap,
    calculate_history_gaps,
)

NOW_MS = 1_800_000_000_000
# NOW_MS less 7 days of 86,400,000 ms.
SEVEN_DAYS_AGO_MS = 1_799_395_200_000
GAP_MS = 60_000
KEPT_DAYS = 7
LOOKAHEAD_MS = 60_000


def bucket(first_ms: int, last_ms: int) -> IngestBucket:
    return IngestBucket(first_ms - first_ms % 10_000, first_ms, last_ms)


def gaps_of(*buckets: IngestBucket) -> HistoryGaps:
    return calculate_history_gaps(buckets, NOW_MS, GAP_MS, KEPT_DAYS, LOOKAHEAD_MS)


class TestCalculateHistoryGapsStretch:
    def test_a_stretch_of_the_limit_without_a_report_is_no_gap(self) -> None:
        history = gaps_of(
            bucket(1_799_900_001_000, 1_799_900_002_000),
            bucket(1_799_900_062_000, 1_799_900_063_000),
        )

        assert history.gaps == ()

    def test_a_stretch_1_ms_over_the_limit_is_a_gap_from_the_last_report_to_the_next(self) -> None:
        history = gaps_of(
            bucket(1_799_900_001_000, 1_799_900_002_000),
            bucket(1_799_900_062_001, 1_799_900_063_000),
        )

        assert history.gaps == (RecordingGap(1_799_900_002_000, 1_799_900_062_001),)


class TestCalculateHistoryGapsBounds:
    def test_the_history_starts_at_the_first_report_when_that_is_inside_the_kept_days(
        self,
    ) -> None:
        history = gaps_of(bucket(1_799_900_001_000, 1_799_900_002_000))

        assert history.history_start_ms == 1_799_900_001_000

    def test_the_history_starts_the_kept_days_ago_when_the_first_report_is_older(self) -> None:
        history = gaps_of(bucket(1_799_390_000_000, 1_799_390_001_000))

        assert history.history_start_ms == SEVEN_DAYS_AGO_MS

    def test_a_gap_that_began_before_the_history_start_is_cut_at_it(self) -> None:
        history = gaps_of(
            bucket(1_799_390_000_000, 1_799_390_001_000),
            bucket(1_799_900_001_000, 1_799_900_002_000),
        )

        assert history.gaps == (RecordingGap(SEVEN_DAYS_AGO_MS, 1_799_900_001_000),)

    @pytest.mark.parametrize(
        ("first_ms", "last_ms"),
        [(1_799_395_190_000, 1_799_395_201_000), (1_799_395_200_000, 1_799_395_201_000)],
        ids=["before it", "exactly at it"],
    )
    def test_a_gap_that_ended_by_the_history_start_is_not_listed(
        self, first_ms: int, last_ms: int
    ) -> None:
        history = gaps_of(
            bucket(1_799_390_000_000, 1_799_390_001_000),
            bucket(first_ms, last_ms),
        )

        assert history.gaps == ()

    def test_recorded_until_is_a_look_ahead_before_the_newest_ingest_time_of_any_bucket(
        self,
    ) -> None:
        history = gaps_of(
            bucket(1_799_900_010_000, 1_799_900_017_000),
            bucket(1_799_900_001_000, 1_799_900_002_000),
        )

        assert history.recorded_until_ms == 1_799_899_957_000

    def test_no_bucket_gives_no_history_start_and_no_recorded_until(self) -> None:
        history = gaps_of()

        assert history == HistoryGaps(history_start_ms=None, recorded_until_ms=None, gaps=())
