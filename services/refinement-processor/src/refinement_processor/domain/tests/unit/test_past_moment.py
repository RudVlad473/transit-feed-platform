from dataclasses import replace

import pytest

from refinement_processor.domain.past_moment import (
    EndedHalt,
    Halts,
    MomentWindow,
    PastMoment,
    PositionRow,
    RunningHalt,
    TrailPoint,
    VehicleTrail,
    build_past_moment,
)

WINDOW = MomentWindow(
    trail_ms=180_000,
    warmup_ms=60_000,
    lookahead_ms=60_000,
    point_spacing_ms=3_000,
    max_points=300,
    age_limit_ms=30_000,
    halt_lookback_ms=3_600_000,
)
AT_MS = 1_000_000


def kept_report(
    time_ms: int,
    vehicle: str = "01216",
    *,
    ingest_ms: int | None = None,
    mode: str = "bus",
    latitude: float | None = 60.17,
    longitude: float | None = 24.94,
) -> tuple[PositionRow, int]:
    """A report the cleaning rules kept, whose capped time is its Event time."""
    ingested = time_ms if ingest_ms is None else ingest_ms
    return ("0055", vehicle, mode, time_ms, ingested, latitude, longitude), time_ms


def ingest_times(moment: PastMoment) -> dict[str, int]:
    """Each listed Vehicle's Ingest time, by its number."""
    return {vehicle.vehicle_number: vehicle.ingest_time_ms for vehicle in moment.vehicles}


def point_times(moment: PastMoment) -> list[int]:
    [vehicle] = moment.vehicles
    return [point.time_ms for point in vehicle.points]


class TestTheCutAtTheMoment:
    def test_reports_count_from_the_start_of_the_trail_to_the_moment_both_included(self) -> None:
        kept = [
            kept_report(819_999),
            kept_report(820_000),
            kept_report(1_000_000),
            kept_report(1_000_001),
        ]

        moment = build_past_moment(AT_MS, kept, WINDOW)

        assert moment == PastMoment(
            at_ms=1_000_000,
            vehicles=(
                VehicleTrail(
                    operator_id="0055",
                    vehicle_number="01216",
                    mode="bus",
                    ingest_time_ms=1_000_000,
                    points=(
                        TrailPoint(820_000, 60.17, 24.94),
                        TrailPoint(1_000_000, 60.17, 24.94),
                    ),
                ),
            ),
        )

    def test_no_reports_give_no_vehicle_and_no_halt(self) -> None:
        moment = build_past_moment(AT_MS, [], WINDOW)

        assert moment == PastMoment(at_ms=1_000_000, vehicles=(), halts=(), ended_halts=())

    def test_the_mode_is_that_of_the_newest_report_at_or_before_the_moment(self) -> None:
        kept = [
            kept_report(900_000, mode="bus"),
            kept_report(901_000, mode="tram"),
            kept_report(1_000_001, mode="train"),
        ]

        moment = build_past_moment(AT_MS, kept, WINDOW)

        assert [vehicle.mode for vehicle in moment.vehicles] == ["tram"]

    def test_a_report_past_the_moment_does_not_end_the_reading_of_the_others(self) -> None:
        kept = [kept_report(1_000_001, "A"), kept_report(999_000, "B")]

        moment = build_past_moment(AT_MS, kept, WINDOW)

        assert ingest_times(moment) == {"B": 999_000}

    @pytest.mark.parametrize(
        ("latitude", "longitude"),
        [(float("nan"), 24.94), (60.17, float("inf")), (60.17, None)],
        ids=["latitude is no number", "longitude is infinite", "no longitude"],
    )
    def test_a_report_with_no_position_gives_no_point_and_the_next_one_still_counts(
        self, latitude: float | None, longitude: float | None
    ) -> None:
        kept = [
            kept_report(900_000, latitude=latitude, longitude=longitude),
            kept_report(903_000),
        ]

        moment = build_past_moment(AT_MS, kept, WINDOW)

        assert point_times(moment) == [903_000]


class TestThinning:
    def test_a_point_is_kept_the_spacing_after_the_newest_kept_one_and_not_sooner(self) -> None:
        kept = [kept_report(900_000), kept_report(902_999), kept_report(903_000)]

        moment = build_past_moment(AT_MS, kept, WINDOW)

        assert point_times(moment) == [900_000, 903_000]

    def test_the_oldest_points_over_the_count_are_dropped(self) -> None:
        kept = [kept_report(900_000), kept_report(903_000), kept_report(906_000)]

        moment = build_past_moment(AT_MS, kept, replace(WINDOW, max_points=2))

        assert point_times(moment) == [903_000, 906_000]


class TestTheAgeLimit:
    def test_a_report_ingested_after_the_moment_leaves_no_vehicle_out(self) -> None:
        kept = [
            kept_report(998_000, "A"),
            kept_report(998_000, "B"),
            kept_report(990_000, "C", ingest_ms=1_040_000),
        ]

        moment = build_past_moment(AT_MS, kept, WINDOW)

        assert ingest_times(moment) == {"A": 998_000, "B": 998_000, "C": 998_000}

    @pytest.mark.parametrize(
        ("own_ingest_ms", "listed"),
        [(969_000, {"A": 999_000, "B": 969_000}), (968_999, {"A": 999_000})],
    )
    def test_a_vehicle_over_the_limit_behind_the_newest_ingest_time_is_left_out(
        self, own_ingest_ms: int, listed: dict[str, int]
    ) -> None:
        kept = [kept_report(999_000, "A"), kept_report(own_ingest_ms, "B")]

        moment = build_past_moment(AT_MS, kept, WINDOW)

        assert ingest_times(moment) == listed

    @pytest.mark.parametrize(
        ("newest_ingest_ms", "listed"),
        [(1_000_000, {"A": 1_000_000}), (1_000_001, {"A": 969_999, "B": 969_999})],
    )
    def test_the_newest_ingest_time_is_one_at_or_before_the_moment(
        self, newest_ingest_ms: int, listed: dict[str, int]
    ) -> None:
        kept = [
            kept_report(969_999, "B"),
            kept_report(999_000, "A", ingest_ms=newest_ingest_ms),
        ]

        moment = build_past_moment(AT_MS, kept, WINDOW)

        assert ingest_times(moment) == listed

    def test_a_report_timed_after_the_moment_does_not_move_the_newest_ingest_time(self) -> None:
        kept = [kept_report(969_999, "B"), kept_report(1_000_001, "A", ingest_ms=1_000_000)]

        moment = build_past_moment(AT_MS, kept, WINDOW)

        assert ingest_times(moment) == {"B": 969_999}

    def test_a_report_without_a_position_moves_the_newest_ingest_time(self) -> None:
        kept = [kept_report(969_999, "B"), kept_report(1_000_000, "A", latitude=None)]

        moment = build_past_moment(AT_MS, kept, WINDOW)

        assert ingest_times(moment) == {}

    def test_when_every_report_was_ingested_late_all_are_listed_as_of_the_moment(self) -> None:
        kept = [
            kept_report(900_000, "A", ingest_ms=1_000_005),
            kept_report(999_000, "B", ingest_ms=1_050_000),
        ]

        moment = build_past_moment(AT_MS, kept, WINDOW)

        assert ingest_times(moment) == {"A": 1_000_000, "B": 1_000_000}


class TestHalts:
    def test_only_the_halts_of_a_listed_vehicle_are_taken(self) -> None:
        # "B" is over the age limit; "01216" of another operator is another vehicle.
        kept = [kept_report(900_000, "B"), kept_report(999_000, "A")]
        listed = RunningHalt("0055", "A", "bus", 990_000, 60.17, 24.94)
        ended = EndedHalt("0055", "A", "bus", 970_000, 980_000, 60.17, 24.94)
        halts = Halts(
            running=(
                listed,
                RunningHalt("0055", "B", "bus", 890_000, 60.17, 24.94),
                RunningHalt("0022", "A", "bus", 990_000, 60.17, 24.94),
            ),
            ended=(ended, EndedHalt("0055", "B", "bus", 880_000, 890_000, 60.17, 24.94)),
        )

        moment = build_past_moment(AT_MS, kept, WINDOW).with_halts(halts)

        assert (moment.halts, moment.ended_halts) == ((listed,), (ended,))
