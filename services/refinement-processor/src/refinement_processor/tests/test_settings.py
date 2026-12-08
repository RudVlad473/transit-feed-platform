from pathlib import Path

import pytest
from pydantic import ValidationError

from refinement_processor.domain.cleaning_rules import CleaningThresholds
from refinement_processor.settings import Settings, load_cleaning_thresholds

PROJECT_TOML = """\
[trail]
seconds = 180
max_gap_seconds = 12

[cleaning]
max_event_ahead_seconds = 7
max_event_behind_seconds = 200
max_speed_ms = 55
max_repeat_seconds = 4
"""


def test_the_cleaning_table_and_the_gap_load_as_the_literal_thresholds(tmp_path: Path) -> None:
    path = tmp_path / "project.toml"
    path.write_text(PROJECT_TOML, encoding="utf-8")

    thresholds = load_cleaning_thresholds(path)

    assert thresholds == CleaningThresholds(
        max_event_ahead_seconds=7,
        max_event_behind_seconds=200,
        max_gap_seconds=12,
        max_speed_ms=55,
        max_repeat_seconds=4,
    )


def test_a_missing_key_raises(tmp_path: Path) -> None:
    path = tmp_path / "project.toml"
    path.write_text(PROJECT_TOML.replace("max_speed_ms = 55\n", ""), encoding="utf-8")

    with pytest.raises(ValidationError, match="max_speed_ms"):
        load_cleaning_thresholds(path)


def test_a_mistyped_key_raises(tmp_path: Path) -> None:
    path = tmp_path / "project.toml"
    path.write_text(
        PROJECT_TOML.replace("max_repeat_seconds = 4", 'max_repeat_seconds = "4"'), encoding="utf-8"
    )

    with pytest.raises(ValidationError, match="max_repeat_seconds"):
        load_cleaning_thresholds(path)


def settings(**overrides: object) -> Settings:
    values: dict[str, object] = {"kafka_bootstrap_servers": "k:9092", "schema_registry_url": "u"}
    return Settings.model_validate(values | overrides)


@pytest.mark.parametrize("port", [1, 65535])
def test_a_health_port_at_either_end_of_the_range_is_accepted(port: int) -> None:
    loaded = settings(health_port=port)

    assert loaded.health_port == port


@pytest.mark.parametrize(
    ("field", "value"),
    [("health_port", 0), ("health_port", 65536), ("kafka_bootstrap_servers", "")],
)
def test_a_setting_outside_its_bounds_raises(field: str, value: object) -> None:
    with pytest.raises(ValidationError, match=field):
        settings(**{field: value})
