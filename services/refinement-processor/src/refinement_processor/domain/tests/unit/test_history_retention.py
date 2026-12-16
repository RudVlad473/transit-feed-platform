from datetime import UTC, date, datetime

import pytest

from refinement_processor.domain.history_retention import expired_before


@pytest.mark.parametrize(
    ("run_date", "kept_days", "expected"),
    [
        (date(2026, 12, 20), 7, datetime(2026, 12, 14, tzinfo=UTC)),
        (date(2026, 3, 1), 7, datetime(2026, 2, 23, tzinfo=UTC)),
        (date(2028, 3, 1), 7, datetime(2028, 2, 24, tzinfo=UTC)),
        (date(2027, 1, 3), 7, datetime(2026, 12, 28, tzinfo=UTC)),
        (date(2026, 12, 20), 1, datetime(2026, 12, 20, tzinfo=UTC)),
    ],
    ids=["a week", "across a month end", "across a leap day", "across a year end", "one day"],
)
def test_the_cutoff_is_midnight_utc_of_the_oldest_kept_day(
    run_date: date, kept_days: int, expected: datetime
) -> None:
    assert expired_before(run_date, kept_days) == expected


@pytest.mark.parametrize("kept_days", [0, -1])
def test_fewer_than_one_kept_day_raises(kept_days: int) -> None:
    with pytest.raises(ValueError, match="kept_days"):
        expired_before(date(2026, 12, 20), kept_days)
