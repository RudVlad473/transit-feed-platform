"""The encode query lists the record's fields itself, so a field the schema gains must reach it."""

import json
import re
from pathlib import Path

QUERY_FILE = Path(__file__).resolve().parents[1] / "encode_clean_records.sql"
SCHEMA_FILE = Path(__file__).resolve().parents[7] / "schemas" / "VehiclePosition.avsc"
# The closing parenthesis is the one at the indentation of `STRUCT(`.
STRUCT_BLOCK = re.compile(r"^( *)STRUCT\(\n(?P<members>.*?)\n\1\)", re.MULTILINE | re.DOTALL)


def struct_members(query: str) -> list[str]:
    """The members of the query's `STRUCT(...)` as written, one to a line."""
    block = STRUCT_BLOCK.search(query)
    assert block is not None, "the query has no STRUCT( ... ) block"
    return [line.strip().removesuffix(",") for line in block["members"].splitlines()]


def test_encode_query_writes_every_raw_field_in_order_then_rule_version() -> None:
    schema = json.loads(SCHEMA_FILE.read_text(encoding="utf-8"))
    raw_names = [field["name"] for field in schema["fields"]]
    computed = {"event_time": "timestamp_millis(time_ms) AS event_time"}

    members = struct_members(QUERY_FILE.read_text(encoding="utf-8"))

    assert members == [
        *(computed.get(name, name) for name in raw_names),
        ":rule_version AS rule_version",
    ]
