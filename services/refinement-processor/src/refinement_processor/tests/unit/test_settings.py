from pathlib import Path

import pytest
from pydantic import SecretStr, ValidationError

from refinement_processor.domain.cleaning_rules import CleaningThresholds
from refinement_processor.domain.past_moment import MomentWindow
from refinement_processor.settings import Settings

MOMENT_PROJECT_TOML = """\
[trail]
seconds = 170
point_spacing_seconds = 2
max_points = 100

[history]
warmup_seconds = 50
lookahead_seconds = 40
halt_lookback_seconds = 3000

[vehicle]
age_limit_seconds = 20
"""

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


def settings(**overrides: object) -> Settings:
    values: dict[str, object] = {"kafka_bootstrap_servers": "k:9092", "schema_registry_url": "u"}
    return Settings.model_validate(values | overrides)


class TestLoadCleaningThresholds:
    def test_the_cleaning_table_and_the_gap_load_as_the_literal_thresholds(
        self, tmp_path: Path
    ) -> None:
        path = tmp_path / "project.toml"
        path.write_text(PROJECT_TOML, encoding="utf-8")

        thresholds = settings(project_settings_path=str(path)).load_cleaning_thresholds()

        assert thresholds == CleaningThresholds(
            max_event_ahead_seconds=7,
            max_event_behind_seconds=200,
            max_gap_seconds=12,
            max_speed_ms=55,
            max_repeat_seconds=4,
        )

    @pytest.mark.parametrize(
        ("line", "replacement", "key"),
        [
            ("max_speed_ms = 55\n", "", "max_speed_ms"),
            ("max_repeat_seconds = 4", 'max_repeat_seconds = "4"', "max_repeat_seconds"),
        ],
        ids=["missing", "mistyped"],
    )
    def test_a_missing_or_mistyped_key_raises(
        self, tmp_path: Path, line: str, replacement: str, key: str
    ) -> None:
        path = tmp_path / "project.toml"
        path.write_text(PROJECT_TOML.replace(line, replacement), encoding="utf-8")

        with pytest.raises(ValidationError, match=key):
            settings(project_settings_path=str(path)).load_cleaning_thresholds()


class TestLoadMomentWindow:
    def test_the_trail_history_and_age_keys_load_as_the_literal_window(
        self, tmp_path: Path
    ) -> None:
        path = tmp_path / "project.toml"
        path.write_text(MOMENT_PROJECT_TOML, encoding="utf-8")

        window = settings(project_settings_path=str(path)).load_moment_window()

        assert window == MomentWindow(
            trail_ms=170_000,
            warmup_ms=50_000,
            lookahead_ms=40_000,
            point_spacing_ms=2_000,
            max_points=100,
            age_limit_ms=20_000,
            halt_lookback_ms=3_000_000,
        )


class TestLoadHistoryDays:
    def test_the_days_of_the_history_table_load_as_the_literal_number(self, tmp_path: Path) -> None:
        path = tmp_path / "project.toml"
        path.write_text("[history]\ndays = 7\n", encoding="utf-8")

        assert settings(project_settings_path=str(path)).load_history_days() == 7

    @pytest.mark.parametrize(
        "document",
        ["[trail]\nmax_gap_seconds = 12\n", "[history]\n", '[history]\ndays = "7"\n'],
        ids=["no table", "no key", "mistyped"],
    )
    def test_a_missing_table_or_a_missing_or_mistyped_key_raises(
        self, tmp_path: Path, document: str
    ) -> None:
        path = tmp_path / "project.toml"
        path.write_text(document, encoding="utf-8")

        with pytest.raises(ValidationError, match="history"):
            settings(project_settings_path=str(path)).load_history_days()


class TestLoadHistoryGapSeconds:
    def test_the_gap_limit_of_the_history_table_loads_as_the_literal_number(
        self, tmp_path: Path
    ) -> None:
        path = tmp_path / "project.toml"
        path.write_text("[history]\ngap_seconds = 45\n", encoding="utf-8")

        assert settings(project_settings_path=str(path)).load_history_gap_seconds() == 45

    @pytest.mark.parametrize(
        "document",
        ["[history]\n", '[history]\ngap_seconds = "45"\n', "[history]\ngap_seconds = 10\n"],
        ids=["no key", "mistyped", "no longer than a bucket"],
    )
    def test_a_gap_limit_that_is_missing_mistyped_or_too_short_raises(
        self, tmp_path: Path, document: str
    ) -> None:
        path = tmp_path / "project.toml"
        path.write_text(document, encoding="utf-8")

        with pytest.raises(ValidationError, match="gap_seconds"):
            settings(project_settings_path=str(path)).load_history_gap_seconds()


class TestSettings:
    def test_the_catalog_settings_load_from_their_environment_names_and_hide_the_secret(
        self, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        monkeypatch.setenv("CATALOG_URI", "http://store:8181")
        monkeypatch.setenv("S3_ENDPOINT", "http://store:8333")
        monkeypatch.setenv("AWS_ACCESS_KEY_ID", "key-of-the-store")
        monkeypatch.setenv("AWS_SECRET_ACCESS_KEY", "secret-of-the-store")

        loaded = settings()

        assert loaded.catalog_uri == "http://store:8181"
        assert loaded.s3_endpoint == "http://store:8333"
        assert loaded.aws_access_key_id == "key-of-the-store"
        assert loaded.aws_secret_access_key == SecretStr("secret-of-the-store")
        assert "secret-of-the-store" not in repr(loaded)

    def test_no_catalog_is_set_when_the_environment_names_none(
        self, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        monkeypatch.delenv("CATALOG_URI", raising=False)

        loaded = settings()

        assert loaded.catalog_uri is None

    @pytest.mark.parametrize("port", [1, 65535])
    def test_a_health_port_at_either_end_of_the_range_is_accepted(self, port: int) -> None:
        loaded = settings(health_port=port)

        assert loaded.health_port == port

    @pytest.mark.parametrize(
        ("field", "value"),
        [("health_port", 0), ("health_port", 65536), ("kafka_bootstrap_servers", "")],
    )
    def test_a_setting_outside_its_bounds_raises(self, field: str, value: object) -> None:
        with pytest.raises(ValidationError, match=field):
            settings(**{field: value})
