"""Structured logging: one JSON object per line on standard output (DEFAULTS C-033)."""

import json


def log_event(event: str, **fields: str) -> None:
    # json.dumps escapes quotes and newlines, so an untrusted topic cannot forge a second line.
    print(json.dumps({"event": event, **fields}), flush=True)
