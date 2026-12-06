"""CleanVehiclePosition carries every VehiclePosition field in order, then the required rule_version."""

import json
from pathlib import Path
from typing import Any

SCHEMA_DIR = Path(__file__).resolve().parents[3] / "schemas"


def fields_of(schema_file: str) -> list[dict[str, Any]]:
    schema = json.loads((SCHEMA_DIR / schema_file).read_text(encoding="utf-8"))
    fields: list[dict[str, Any]] = schema["fields"]
    return fields


def shape(field: dict[str, Any]) -> tuple[str, Any, bool, Any]:
    """Name, type, whether a default is declared, and the default: the docs are free to differ."""
    return (field["name"], field["type"], "default" in field, field.get("default"))


def test_clean_fields_are_the_raw_fields_in_order_by_name_type_and_default() -> None:
    raw = [shape(field) for field in fields_of("VehiclePosition.avsc")]

    clean = [shape(field) for field in fields_of("CleanVehiclePosition.avsc")]

    assert clean[: len(raw)] == raw


def test_clean_adds_exactly_one_field_rule_version_of_type_int_with_no_default() -> None:
    raw_count = len(fields_of("VehiclePosition.avsc"))

    added = [shape(field) for field in fields_of("CleanVehiclePosition.avsc")[raw_count:]]

    assert added == [("rule_version", "int", False, None)]
