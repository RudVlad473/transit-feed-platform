"""The HSL documentation's example message (fixtures/hsl_doc_vp_0055_01216.json) as test input."""

import json
from datetime import UTC, datetime
from pathlib import Path

FIXTURE = Path(__file__).parent / "fixtures" / "hsl_doc_vp_0055_01216.json"
REPO_ROOT = Path(__file__).resolve().parents[5]
VEHICLE_POSITION_SCHEMA = REPO_ROOT / "schemas" / "VehiclePosition.avsc"

# A fixed Ingest time: ingest_time comes from an injected clock, never from the wall clock.
FIXED_NOW = datetime(2026, 11, 25, 12, 0, 0, tzinfo=UTC)


def fixed_clock() -> datetime:
    return FIXED_NOW


def example_topic() -> str:
    return str(json.loads(FIXTURE.read_text(encoding="utf-8"))["topic"])


def example_payload(**overrides: object) -> bytes:
    """The example payload as compact UTF-8 JSON, with VP fields replaced by `overrides`."""
    wrapper = json.loads(FIXTURE.read_text(encoding="utf-8"))["payload"]
    wrapper["VP"].update(overrides)
    return json.dumps(wrapper, separators=(",", ":")).encode("utf-8")


def example_payload_without(*fields: str) -> bytes:
    """The example payload with the named VP fields absent altogether (not null)."""
    wrapper = json.loads(FIXTURE.read_text(encoding="utf-8"))["payload"]
    for field in fields:
        del wrapper["VP"][field]
    return json.dumps(wrapper, separators=(",", ":")).encode("utf-8")
