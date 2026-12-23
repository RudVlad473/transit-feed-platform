from refinement_processor.domain.past_moment import (
    MomentWindow,
    PastMoment,
    PositionRow,
    TrailPoint,
    VehicleTrail,
    build_past_moment,
)

WINDOW = MomentWindow(trail_ms=180_000, warmup_ms=60_000, lookahead_ms=60_000)
AT_MS = 1_000_000


def kept_report(time_ms: int) -> tuple[PositionRow, int]:
    """A report the cleaning rules kept, whose capped time is its Event and Ingest time."""
    return ("0055", "01216", "bus", time_ms, time_ms, 60.17, 24.94), time_ms


def test_reports_count_from_the_start_of_the_trail_to_the_moment_both_included() -> None:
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


def test_no_reports_give_no_vehicle_and_no_halt() -> None:
    moment = build_past_moment(AT_MS, [], WINDOW)

    assert moment == PastMoment(at_ms=1_000_000, vehicles=(), halts=(), ended_halts=())
