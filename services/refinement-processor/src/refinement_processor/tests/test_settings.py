from pathlib import Path

import pytest
from pydantic import ValidationError

from refinement_processor.domain.cleaning_rules import CleaningThresholds
from refinement_processor.settings import load_cleaning_thresholds

PROJECT_TOML = """\
[trail]
seconds = 180
max_gap_seconds = 12

[cleaning]
max_event_ahead_seconds = 7
max_speed_ms = 55
max_repeat_seconds = 4
"""


def test_the_cleaning_table_and_the_gap_load_as_the_literal_thresholds(tmp_path: Path) -> None:
    path = tmp_path / "project.toml"
    path.write_text(PROJECT_TOML, encoding="utf-8")

    thresholds = load_cleaning_thresholds(path)

    assert thresholds == CleaningThresholds(
        max_event_ahead_seconds=7, max_gap_seconds=12, max_speed_ms=55, max_repeat_seconds=4
    )


def test_a_missing_key_raises(tmp_path: Path) -> None:
    path = tmp_path / "project.toml"
    path.write_text(PROJECT_TOML.replace("max_speed_ms = 55\n", ""), encoding="utf-8")

    with pytest.raises(ValidationError, match="max_speed_ms"):
        load_cleaning_thresholds(path)
