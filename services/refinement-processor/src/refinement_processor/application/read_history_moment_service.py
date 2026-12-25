"""The use case: the picture at a past moment, from the history's rows.

The live cleaning rules run over the rows again: no cleaned history is stored.
"""

from refinement_processor.application.ports.outbound import FetchPositionRowsPort
from refinement_processor.domain.cleaning_pass import clean_rows
from refinement_processor.domain.cleaning_rules import CleaningThresholds
from refinement_processor.domain.past_moment import MomentWindow, PastMoment, build_past_moment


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
    return build_past_moment(at_ms, clean_rows(rows, thresholds), window)
