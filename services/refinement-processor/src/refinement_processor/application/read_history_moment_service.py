"""The use case: the picture at a past moment, from the history's rows.

The live cleaning rules run over the rows again: no cleaned history is stored.
"""

from collections.abc import Iterable, Iterator

from refinement_processor.application.ports.outbound import FetchPositionRowsPort
from refinement_processor.domain.cleaning_rules import (
    CleaningThresholds,
    LastKeptReport,
    ReportedPosition,
    decide,
)
from refinement_processor.domain.past_moment import (
    MomentWindow,
    PastMoment,
    PositionRow,
    build_past_moment,
)


def _kept_reports(
    rows: Iterable[PositionRow], thresholds: CleaningThresholds
) -> Iterator[tuple[PositionRow, int]]:
    """The rows `decide` keeps, each with its capped time.

    One Vehicle's rows follow one another, so one Vehicle's state is held at a time. A row with no
    Event time is one the live path could not read, and is skipped as there.
    """
    vehicle: tuple[str, str] | None = None
    last: LastKeptReport | None = None
    for row in rows:
        operator_id, vehicle_number, _, event_ms, ingest_ms, latitude, longitude = row
        if event_ms is None:
            continue
        if (operator_id, vehicle_number) != vehicle:
            vehicle = (operator_id, vehicle_number)
            last = None
        decision = decide(
            last, ReportedPosition(event_ms, ingest_ms, latitude, longitude), thresholds
        )
        last = decision.state
        if decision.drop_reason is None:
            yield row, decision.time_ms


def read_history_moment(
    at_ms: int,
    *,
    thresholds: CleaningThresholds,
    window: MomentWindow,
    fetch_position_rows: FetchPositionRowsPort,
) -> PastMoment:
    rows = fetch_position_rows(
        at_ms - window.trail_ms - window.warmup_ms, at_ms + window.lookahead_ms
    )
    return build_past_moment(at_ms, _kept_reports(rows, thresholds), window)
