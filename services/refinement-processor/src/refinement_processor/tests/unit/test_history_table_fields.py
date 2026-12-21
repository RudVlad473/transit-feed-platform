"""Each history table holds its value schema's fields in order, then the archive's own columns.

The archive leaves out a field its table has no column for, so a field added to a schema would
go unstored without a word if the table definition did not follow.
"""

import json
import re
from pathlib import Path

import pytest

ICEBERG_ADAPTER = Path(__file__).parents[2] / "adapters" / "outbound" / "iceberg"
STATEMENTS = ICEBERG_ADAPTER / "create_history_tables.sql"
SCHEMA_DIR = Path(__file__).resolve().parents[6] / "schemas"
ARCHIVE_COLUMNS = [
    "feed_source",
    "kafka_topic_id",
    "kafka_partition",
    "kafka_offset",
    "appended_time",
    "undecoded_value",
]


def fields_of(schema_file: str) -> list[str]:
    schema = json.loads((SCHEMA_DIR / schema_file).read_text(encoding="utf-8"))
    return [field["name"] for field in schema["fields"]]


def columns_of(table: str) -> list[str]:
    """The column names of the table, as its definition lists them, one to a line."""
    # The table's name is followed by " (" only where it is defined.
    definition = re.search(
        rf"{re.escape(table)} \(\n(.*?)\n\)",
        STATEMENTS.read_text(encoding="utf-8"),
        flags=re.DOTALL,
    )
    assert definition is not None, f"no definition of {table}"
    return [line.split()[0] for line in definition[1].splitlines()]


@pytest.mark.parametrize(
    ("table", "schema_file"),
    [
        ("lake.history.positions", "VehiclePosition.avsc"),
        ("lake.history.stop_events", "StopEvent.avsc"),
    ],
)
def test_a_history_table_holds_its_schemas_fields_then_the_archive_columns(
    table: str, schema_file: str
) -> None:
    columns = columns_of(table)

    assert columns == fields_of(schema_file) + ARCHIVE_COLUMNS
