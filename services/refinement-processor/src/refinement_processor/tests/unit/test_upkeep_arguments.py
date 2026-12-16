from datetime import date

import pytest

from refinement_processor.upkeep import parse_run_date


@pytest.mark.parametrize(
    ("arguments", "today", "expected"),
    [
        ([], date(2026, 12, 21), date(2026, 12, 20)),
        ([], date(2026, 3, 1), date(2026, 2, 28)),
        (["--date", "2026-12-18"], date(2026, 12, 21), date(2026, 12, 18)),
    ],
    ids=["yesterday by default", "yesterday across a month end", "the date given"],
)
def test_the_run_date_is_the_one_given_or_yesterday(
    arguments: list[str], today: date, expected: date
) -> None:
    assert parse_run_date(arguments, today) == expected


@pytest.mark.parametrize("given", ["2026-13-01", "20-12-2026", "yesterday"])
def test_a_date_that_is_not_a_calendar_date_in_iso_form_exits(given: str) -> None:
    with pytest.raises(SystemExit):
        parse_run_date(["--date", given], date(2026, 12, 21))
