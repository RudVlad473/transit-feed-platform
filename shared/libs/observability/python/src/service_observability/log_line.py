"""Structured logging: one JSON object per line on standard output (DEFAULTS C-033)."""

import json
from enum import StrEnum


def log_event(event: StrEnum, **fields: str) -> None:
    # json.dumps escapes quotes and newlines, so an untrusted value cannot forge a second line.
    print(json.dumps({"event": event, **fields}), flush=True)
