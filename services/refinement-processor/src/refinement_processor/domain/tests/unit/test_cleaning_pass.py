"""`clean_rows` against `decide`, the rule it writes a second time.

The comparison runs over random streams drawn from the run's seed (pytest-randomly prints it as
`--randomly-seed=N`); no seed is committed.
"""

import math
import random

import pytest

from refinement_processor.domain.cleaning_pass import clean_rows
from refinement_processor.domain.cleaning_rules import (
    CleaningThresholds,
    LastKeptReport,
    ReportedPosition,
    decide,
)
from refinement_processor.domain.past_moment import PositionRow

THRESHOLDS = CleaningThresholds(
    max_event_ahead_seconds=5,
    max_event_behind_seconds=180,
    max_gap_seconds=10,
    max_speed_ms=60,
    max_repeat_seconds=3,
)
STREAMS = 4_000
REPORTS_PER_VEHICLE = 15
# In the order the history's rows come in. Two Operators share a Vehicle number, next to each other.
VEHICLES = (("0022", "1"), ("0022", "2"), ("0055", "2"), ("0055", "3"))
# The steps are coarse, so each limit's two sides are drawn. Between two Ingest times:
INGEST_STEPS_MS = (0, 1, 500, 1_000, 1_000, 2_000, 3_000, 4_000, 10_000, 11_000, 30_000)
# How far a report's Event time lies behind its Ingest time; mostly the same, so the time between
# two Event times is often one of the steps above.
BEHIND_MS = (200,) * 12 + (0, 3_000, -4_000, -5_000, -6_000, -9_000, 179_999, 180_000, 180_001)
# Metres north and east of one point. 59.5 m and 60.5 m in 1 s lie on the two sides of the speed
# limit, and so do the other distances in the seconds above. 2 km is a jump at any of those gaps, so
# the two sides of the longest gap a speed is checked over are drawn too.
NORTH_METRES = (0.0, 0.0, 30.0, 59.5, 60.5, 119.5, 180.5, 600.0, 2_000.0)
EAST_DEGREES = (0.0, 0.0, 0.0, 0.00005, 0.0011)
BROKEN_COORDINATES = (None, math.nan, math.inf)


def coordinates(rng: random.Random) -> tuple[float | None, float | None]:
    latitude = 60.17 + rng.choice(NORTH_METRES) / 111_195
    longitude = 24.94 + rng.choice(EAST_DEGREES)
    if rng.random() < 0.08:
        broken = rng.choice(BROKEN_COORDINATES)
        return (broken, longitude) if rng.random() < 0.5 else (latitude, broken)
    return latitude, longitude


def vehicle_stream(rng: random.Random, operator_id: str, vehicle_number: str) -> list[PositionRow]:
    rows: list[PositionRow] = []
    ingest_ms = 1_000_000_000
    for _ in range(REPORTS_PER_VEHICLE):
        if rows and rng.random() < 0.08:
            rows.append(rows[-1])
            continue
        ingest_ms += rng.choice(INGEST_STEPS_MS)
        event_ms = None if rng.random() < 0.02 else ingest_ms - rng.choice(BEHIND_MS)
        latitude, longitude = coordinates(rng)
        rows.append((operator_id, vehicle_number, "bus", event_ms, ingest_ms, latitude, longitude))
    return rows


def kept_by_decide(rows: list[PositionRow]) -> list[tuple[PositionRow, int]]:
    """The expected answer: `decide` report by report, a state per Vehicle."""
    states: dict[tuple[str, str], LastKeptReport | None] = {}
    kept: list[tuple[PositionRow, int]] = []
    for row in rows:
        operator_id, vehicle_number, _, event_ms, ingest_ms, latitude, longitude = row
        if event_ms is None:
            continue
        key = (operator_id, vehicle_number)
        report = ReportedPosition(event_ms, ingest_ms, latitude, longitude)
        decision = decide(states.get(key), report, THRESHOLDS)
        states[key] = decision.state
        if decision.drop_reason is None:
            kept.append((row, decision.time_ms))
    return kept


def report(
    event_ms: int | None,
    *,
    vehicle: str = "01216",
    ingest_ms: int = 1_000_000,
    latitude: float | None = 60.17,
) -> PositionRow:
    return ("0055", vehicle, "bus", event_ms, ingest_ms, latitude, 24.94)


def test_the_loop_keeps_what_decide_keeps_over_random_streams(
    request: pytest.FixtureRequest,
) -> None:
    seed = request.config.getoption("randomly_seed")
    rng = random.Random(seed)  # noqa: S311  # test input, replayed from the printed seed

    for stream in range(STREAMS):
        rows = [row for vehicle in VEHICLES for row in vehicle_stream(rng, *vehicle)]

        assert list(clean_rows(rows, THRESHOLDS)) == kept_by_decide(rows), (
            f"stream {stream} of --randomly-seed={seed}"
        )


def test_the_first_of_two_copies_of_a_report_is_kept() -> None:
    first = report(1_000_000)
    # Without a position, so that no rule about positions can be the one that drops it.
    second = report(1_000_000, latitude=None)

    kept = list(clean_rows([first, second], THRESHOLDS))

    assert kept == [(first, 1_000_000)]


def test_a_row_without_an_event_time_is_skipped_as_if_it_never_came() -> None:
    first = report(995_000, latitude=60.17)
    # Far off: were it remembered, the report after it would be an impossible jump.
    unread = report(None, latitude=60.27)
    after = report(996_000, latitude=60.1701)

    kept = list(clean_rows([first, unread, after], THRESHOLDS))

    assert kept == [(first, 995_000), (after, 996_000)]


@pytest.mark.parametrize(("ingest_ms", "kept_times"), [(1_180_000, [1_000_000]), (1_180_001, [])])
def test_a_report_ingested_over_180_seconds_after_its_event_time_is_dropped(
    ingest_ms: int, kept_times: list[int]
) -> None:
    rows = [report(1_000_000, ingest_ms=ingest_ms)]

    kept = list(clean_rows(rows, THRESHOLDS))

    assert [time_ms for _, time_ms in kept] == kept_times


def test_a_vehicle_starts_afresh_after_a_vehicle_with_a_later_time() -> None:
    other = report(999_000, vehicle="01216")
    first_of_next = report(998_000, vehicle="01217")

    kept = list(clean_rows([other, first_of_next], THRESHOLDS))

    assert kept == [(other, 999_000), (first_of_next, 998_000)]
