"""The use case: the picture at a past moment, from the history's rows.

The live cleaning rules run over the rows again: no cleaned history is stored.
"""

from refinement_processor.application.ports.outbound import (
    FetchHaltRowsPort,
    FetchPositionRowsPort,
)
from refinement_processor.domain.cleaning_pass import clean_rows
from refinement_processor.domain.cleaning_rules import (
    MILLISECONDS_PER_SECOND,
    CleaningThresholds,
)
from refinement_processor.domain.past_moment import (
    HaltRead,
    MomentWindow,
    PastMoment,
    build_past_moment,
)


def read_history_moment(
    at_ms: int,
    *,
    thresholds: CleaningThresholds,
    window: MomentWindow,
    fetch_position_rows: FetchPositionRowsPort,
    fetch_halt_rows: FetchHaltRowsPort,
) -> PastMoment:
    ingest_to_ms = at_ms + window.lookahead_ms
    rows = fetch_position_rows(at_ms - window.trail_ms - window.warmup_ms, ingest_to_ms)
    moment = build_past_moment(at_ms, clean_rows(rows, thresholds), window)
    halts = fetch_halt_rows(
        HaltRead(
            at_ms=at_ms,
            ingest_from_ms=at_ms - window.halt_lookback_ms,
            ingest_to_ms=ingest_to_ms,
            ended_from_ms=at_ms - window.trail_ms,
            max_event_ahead_ms=thresholds.max_event_ahead_seconds * MILLISECONDS_PER_SECOND,
        )
    )
    return moment.with_halts(halts)
