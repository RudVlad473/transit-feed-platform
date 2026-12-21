import pytest

from refinement_processor.domain.cleaning_rules import (
    RULE_VERSION,
    CleaningThresholds,
    Decision,
    DropReasonEnum,
    LastKeptReport,
    ReportedPosition,
    cap_event_ms,
    decide,
)

THRESHOLDS = CleaningThresholds(
    max_event_ahead_seconds=5,
    max_event_behind_seconds=180,
    max_gap_seconds=10,
    max_speed_ms=60,
    max_repeat_seconds=3,
)
NOON_MS = 1_000_000
LATITUDE = 60.1699
LONGITUDE = 24.9384


def report(
    event_ms: int,
    latitude: float | None = LATITUDE,
    longitude: float | None = LONGITUDE,
    ingest_ms: int | None = None,
) -> ReportedPosition:
    return ReportedPosition(
        event_ms=event_ms,
        ingest_ms=event_ms if ingest_ms is None else ingest_ms,
        latitude=latitude,
        longitude=longitude,
    )


def last_kept(
    time_ms: int = NOON_MS,
    latitude: float | None = LATITUDE,
    longitude: float | None = LONGITUDE,
    event_ms: int | None = None,
    position_time_ms: int | None = NOON_MS,
) -> LastKeptReport:
    return LastKeptReport(
        event_ms=time_ms if event_ms is None else event_ms,
        time_ms=time_ms,
        latitude=latitude,
        longitude=longitude,
        position_time_ms=position_time_ms,
    )


def test_the_rule_version_is_two() -> None:
    assert RULE_VERSION == 2


@pytest.mark.parametrize(
    ("ingest_ms", "expected"),
    [(1_180_000, None), (1_180_001, DropReasonEnum.TOO_OLD)],
)
def test_a_report_ingested_over_180_seconds_after_its_event_time_is_too_old(
    ingest_ms: int, expected: DropReasonEnum | None
) -> None:
    decision = decide(None, report(1_000_000, ingest_ms=ingest_ms), THRESHOLDS)

    assert decision.drop_reason == expected


def test_a_too_old_first_report_gives_the_vehicle_no_state() -> None:
    decision = decide(None, report(1_000_000, ingest_ms=1_180_001), THRESHOLDS)

    assert decision.state is None


def test_a_newer_report_that_is_too_old_leaves_the_state_unchanged() -> None:
    last = last_kept()

    decision = decide(last, report(1_001_000, latitude=60.1700, ingest_ms=1_181_001), THRESHOLDS)

    assert decision.drop_reason == DropReasonEnum.TOO_OLD
    assert decision.time_ms == 1_001_000
    assert decision.state == last


def test_a_copy_of_the_last_kept_report_that_is_too_old_counts_as_too_old() -> None:
    decision = decide(last_kept(), report(1_000_000, ingest_ms=1_180_001), THRESHOLDS)

    assert decision.drop_reason == DropReasonEnum.TOO_OLD


def test_the_first_report_of_a_vehicle_is_kept_and_becomes_its_state() -> None:
    decision = decide(None, report(NOON_MS), THRESHOLDS)

    assert decision == Decision(
        drop_reason=None,
        time_ms=NOON_MS,
        state=LastKeptReport(
            event_ms=1_000_000,
            time_ms=1_000_000,
            latitude=60.1699,
            longitude=24.9384,
            position_time_ms=1_000_000,
        ),
    )


def test_a_report_with_the_last_raw_event_time_is_a_duplicate_at_another_position() -> None:
    last = last_kept()

    decision = decide(last, report(1_000_000, latitude=60.18), THRESHOLDS)

    assert decision.drop_reason == DropReasonEnum.DUPLICATE
    assert decision.state == last


def test_a_report_with_an_earlier_capped_time_is_not_newer() -> None:
    last = last_kept()

    decision = decide(last, report(999_000), THRESHOLDS)

    assert decision.drop_reason == DropReasonEnum.NOT_NEWER
    assert decision.time_ms == 999_000
    assert decision.state == last


def test_a_report_whose_different_raw_time_caps_to_the_same_time_is_not_newer() -> None:
    last = last_kept(time_ms=1_005_000, event_ms=1_008_000)

    decision = decide(last, report(1_009_000, ingest_ms=1_000_000), THRESHOLDS)

    assert decision.drop_reason == DropReasonEnum.NOT_NEWER
    assert decision.time_ms == 1_005_000


def test_the_second_copy_from_a_fast_clock_is_a_duplicate_though_it_caps_to_a_later_time() -> None:
    last = last_kept(time_ms=1_005_000, event_ms=1_100_000)

    decision = decide(last, report(1_100_000, ingest_ms=1_001_000), THRESHOLDS)

    assert decision.drop_reason == DropReasonEnum.DUPLICATE
    assert decision.time_ms == 1_006_000


def test_a_clock_one_hour_ahead_is_capped_and_stored_by_its_raw_time() -> None:
    decision = decide(None, report(4_600_000, ingest_ms=1_000_000), THRESHOLDS)

    assert decision.time_ms == 1_005_000
    assert decision.state == LastKeptReport(
        event_ms=4_600_000,
        time_ms=1_005_000,
        latitude=60.1699,
        longitude=24.9384,
        position_time_ms=1_005_000,
    )


def test_a_normal_report_after_a_far_future_clock_is_still_kept() -> None:
    last = last_kept(time_ms=1_005_000, event_ms=4_600_000)

    decision = decide(last, report(1_006_000, latitude=60.1700), THRESHOLDS)

    assert decision.drop_reason is None
    assert decision.time_ms == 1_006_000


@pytest.mark.parametrize(
    ("event_ms", "expected"),
    [(1_005_000, 1_005_000), (1_005_001, 1_005_000), (1_004_999, 1_004_999)],
)
def test_the_event_time_is_capped_at_ingest_time_plus_five_seconds(
    event_ms: int, expected: int
) -> None:
    capped = cap_event_ms(event_ms, 1_000_000, THRESHOLDS)

    assert capped == expected


@pytest.mark.parametrize(
    ("later_ms", "expected"),
    [(1_003_000, DropReasonEnum.SAME_POSITION), (1_003_001, None)],
)
def test_the_same_position_is_dropped_within_three_seconds_inclusive(
    later_ms: int, expected: DropReasonEnum | None
) -> None:
    decision = decide(last_kept(), report(later_ms), THRESHOLDS)

    assert decision.drop_reason == expected


def test_a_dropped_same_position_report_leaves_the_state_unchanged() -> None:
    last = last_kept()

    decision = decide(last, report(1_002_000), THRESHOLDS)

    assert decision.state == last


def test_a_move_of_exactly_sixty_metres_a_second_is_kept() -> None:
    last = last_kept(latitude=0.0, longitude=10.0)

    decision = decide(last, report(1_003_000, 0.0016187778227438284, 10.0), THRESHOLDS)

    assert decision.drop_reason is None


@pytest.mark.parametrize(
    ("latitude", "expected"),
    [(60.17044, DropReasonEnum.IMPOSSIBLE_JUMP), (60.17043, None)],
)
def test_a_move_over_sixty_metres_a_second_is_an_impossible_jump(
    latitude: float, expected: DropReasonEnum | None
) -> None:
    last = last_kept(latitude=60.1699, longitude=24.9384)

    decision = decide(last, report(1_001_000, latitude, 24.9384), THRESHOLDS)

    assert decision.drop_reason == expected


@pytest.mark.parametrize(
    ("later_ms", "expected"),
    [(1_010_000, DropReasonEnum.IMPOSSIBLE_JUMP), (1_010_001, None)],
)
def test_an_over_speed_move_is_checked_for_ten_seconds_inclusive(
    later_ms: int, expected: DropReasonEnum | None
) -> None:
    decision = decide(last_kept(), report(later_ms, latitude=60.2699), THRESHOLDS)

    assert decision.drop_reason == expected


def test_a_dropped_jump_leaves_the_state_unchanged() -> None:
    last = last_kept()

    decision = decide(last, report(1_001_000, latitude=60.2699), THRESHOLDS)

    assert decision.state == last
    assert decision.time_ms == 1_001_000


@pytest.mark.parametrize(
    ("longitude", "expected"),
    [(24.001080, DropReasonEnum.IMPOSSIBLE_JUMP), (24.001079, None)],
)
def test_an_eastward_move_over_sixty_metres_a_second_is_an_impossible_jump(
    longitude: float, expected: DropReasonEnum | None
) -> None:
    last = last_kept(latitude=60.0, longitude=24.0)

    decision = decide(last, report(1_001_000, 60.0, longitude), THRESHOLDS)

    assert decision.drop_reason == expected


def test_a_report_without_coordinates_is_kept_and_leaves_the_stored_position() -> None:
    decision = decide(last_kept(), report(1_001_000, None, None), THRESHOLDS)

    assert decision == Decision(
        drop_reason=None,
        time_ms=1_001_000,
        state=LastKeptReport(
            event_ms=1_001_000,
            time_ms=1_001_000,
            latitude=60.1699,
            longitude=24.9384,
            position_time_ms=1_000_000,
        ),
    )


def test_a_first_report_without_coordinates_is_kept_with_no_position() -> None:
    decision = decide(None, report(NOON_MS, None, None), THRESHOLDS)

    assert decision.time_ms == 1_000_000
    assert decision.state == LastKeptReport(
        event_ms=1_000_000,
        time_ms=1_000_000,
        latitude=None,
        longitude=None,
        position_time_ms=None,
    )


def test_a_report_with_a_position_after_one_without_any_is_kept() -> None:
    last = last_kept(latitude=None, longitude=None, position_time_ms=None)

    decision = decide(last, report(1_001_000, latitude=60.2699), THRESHOLDS)

    assert decision.drop_reason is None


def test_a_jump_after_a_report_without_coordinates_is_measured_from_the_last_position() -> None:
    last = last_kept(time_ms=1_001_000, position_time_ms=1_000_000)

    decision = decide(last, report(1_002_000, latitude=60.2699), THRESHOLDS)

    assert decision.drop_reason == DropReasonEnum.IMPOSSIBLE_JUMP


def test_a_repeat_after_a_report_without_coordinates_is_measured_from_the_last_position() -> None:
    last = last_kept(time_ms=1_002_500, position_time_ms=1_000_000)

    decision = decide(last, report(1_003_000), THRESHOLDS)

    assert decision.drop_reason == DropReasonEnum.SAME_POSITION


def test_the_ten_seconds_count_from_the_last_position_not_from_a_report_without_one() -> None:
    last = last_kept(time_ms=1_009_000, position_time_ms=1_000_000)

    decision = decide(last, report(1_010_000, latitude=60.2699), THRESHOLDS)

    assert decision.drop_reason == DropReasonEnum.IMPOSSIBLE_JUMP


def test_a_burst_keeps_each_report_once_and_never_the_jump() -> None:
    a = report(994_000, 60.17, 24.94, ingest_ms=1_000_000)
    b = report(996_000, 60.17045, 24.94, ingest_ms=1_000_000)
    c = report(998_000, 60.1709, 24.94, ingest_ms=1_000_000)
    jump = report(999_000, 60.18, 24.94, ingest_ms=1_000_000)
    d = report(1_000_000, 60.17135, 24.94, ingest_ms=1_000_000)
    # `a` is copied at once, and `b` again after newer reports.
    sent = (a, a, b, c, jump, b, d)

    decisions: list[Decision] = []
    for each in sent:
        last = decisions[-1].state if decisions else None
        decisions.append(decide(last, each, THRESHOLDS))

    assert [decision.time_ms for decision in decisions if decision.drop_reason is None] == [
        994_000,
        996_000,
        998_000,
        1_000_000,
    ]


@pytest.mark.parametrize(
    ("latitude", "longitude"),
    [(60.2699, None), (None, 24.9384), (float("nan"), 24.9384), (60.2699, float("inf"))],
)
def test_half_present_or_non_finite_coordinates_count_as_no_coordinates(
    latitude: float | None, longitude: float | None
) -> None:
    last = last_kept()

    decision = decide(last, report(1_001_000, latitude, longitude), THRESHOLDS)

    assert decision.drop_reason is None
    assert decision.state == LastKeptReport(
        event_ms=1_001_000,
        time_ms=1_001_000,
        latitude=60.1699,
        longitude=24.9384,
        position_time_ms=1_000_000,
    )
