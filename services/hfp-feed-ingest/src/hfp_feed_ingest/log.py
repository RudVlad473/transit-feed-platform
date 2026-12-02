"""Structured logging: one JSON object per line on standard output (DEFAULTS C-033)."""

import json

from hfp_feed_ingest.models import LogEvent


def log_event(event: LogEvent, **fields: str) -> None:
    # json.dumps escapes quotes and newlines, so an untrusted topic cannot forge a second line.
    print(json.dumps({"event": event, **fields}), flush=True)
