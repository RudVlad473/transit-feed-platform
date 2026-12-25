"""The past-moment use case, with a stand-in for the history's rows that keeps what it was asked."""

from collections.abc import Iterator

from refinement_processor.application.read_history_moment_service import read_history_moment
from refinement_processor.domain.cleaning_rules import CleaningThresholds
from refinement_processor.domain.past_moment import (
    EndedHalt,
    HaltRead,
    Halts,
    MomentWindow,
    PastMoment,
    PositionRow,
    RunningHalt,
    TrailPoint,
    VehicleTrail,
)

THRESHOLDS = CleaningThresholds(
    max_event_ahead_seconds=5,
    max_event_behind_seconds=180,
    max_gap_seconds=10,
    max_speed_ms=60.0,
    max_repeat_seconds=3,
)
WINDOW = MomentWindow(
    trail_ms=180_000,
    warmup_ms=60_000,
    lookahead_ms=45_000,
    point_spacing_ms=3_000,
    max_points=300,
    age_limit_ms=30_000,
    halt_lookback_ms=3_600_000,
)


class HistoryRowsRecorder:
    """Answers both fetch ports with literal rows and halts, and keeps what each was asked."""

    def __init__(self, rows: tuple[PositionRow, ...], halts: Halts) -> None:
        self._rows = rows
        self._halts = halts
        self.positions_asked: list[tuple[int, int]] = []
        self.halts_asked: list[HaltRead] = []

    def fetch_position_rows(self, ingest_from_ms: int, ingest_to_ms: int) -> Iterator[PositionRow]:
        self.positions_asked.append((ingest_from_ms, ingest_to_ms))
        return iter(self._rows)

    def fetch_halt_rows(self, read: HaltRead) -> Halts:
        self.halts_asked.append(read)
        return self._halts


def read_moment(history: HistoryRowsRecorder) -> PastMoment:
    return read_history_moment(
        10_000_000,
        thresholds=THRESHOLDS,
        window=WINDOW,
        fetch_position_rows=history.fetch_position_rows,
        fetch_halt_rows=history.fetch_halt_rows,
    )


def test_positions_are_read_from_a_trail_and_a_warm_up_before_to_the_look_ahead_after() -> None:
    history = HistoryRowsRecorder((), Halts())

    read_moment(history)

    assert history.positions_asked == [(9_760_000, 10_045_000)]


def test_halts_are_read_from_the_look_back_and_ended_ones_kept_for_the_trail() -> None:
    history = HistoryRowsRecorder((), Halts())

    read_moment(history)

    assert history.halts_asked == [
        HaltRead(
            at_ms=10_000_000,
            ingest_from_ms=6_400_000,
            ingest_to_ms=10_045_000,
            ended_from_ms=9_820_000,
            max_event_ahead_ms=5_000,
        )
    ]


def test_the_moment_holds_the_cleaned_positions_and_the_halts_of_its_vehicles() -> None:
    rows: tuple[PositionRow, ...] = (
        ("0022", "01216", "bus", 9_990_000, 9_990_000, 60.17, 24.94),
        # A degree of latitude in 3 s, which the cleaning rules drop.
        ("0022", "01216", "bus", 9_993_000, 9_993_000, 61.17, 24.94),
        ("0022", "01216", "bus", 9_996_000, 9_996_000, 60.1701, 24.94),
    )
    halts = Halts(
        running=(
            RunningHalt("0022", "01216", "bus", 9_996_000, 60.1701, 24.94),
            RunningHalt("0022", "02", "bus", 9_996_000, 60.18, 24.95),
        ),
        ended=(
            EndedHalt("0022", "01216", "bus", 9_900_000, 9_910_000, 60.16, 24.93),
            EndedHalt("0022", "02", "bus", 9_900_000, 9_910_000, 60.18, 24.95),
        ),
    )

    moment = read_moment(HistoryRowsRecorder(rows, halts))

    assert moment == PastMoment(
        at_ms=10_000_000,
        vehicles=(
            VehicleTrail(
                operator_id="0022",
                vehicle_number="01216",
                mode="bus",
                ingest_time_ms=9_996_000,
                points=(
                    TrailPoint(9_990_000, 60.17, 24.94),
                    TrailPoint(9_996_000, 60.1701, 24.94),
                ),
            ),
        ),
        halts=(RunningHalt("0022", "01216", "bus", 9_996_000, 60.1701, 24.94),),
        ended_halts=(EndedHalt("0022", "01216", "bus", 9_900_000, 9_910_000, 60.16, 24.93),),
    )
