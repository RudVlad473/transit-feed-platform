"""The live cleaning rule written a second time, as one loop over the rows of many Vehicles."""

from collections.abc import Iterable, Iterator

from refinement_processor.domain.cleaning_rules import CleaningThresholds
from refinement_processor.domain.past_moment import PositionRow


def clean_rows(
    rows: Iterable[PositionRow], thresholds: CleaningThresholds
) -> Iterator[tuple[PositionRow, int]]:
    """The rows the cleaning rules keep, each with its capped time."""
    return iter(())
