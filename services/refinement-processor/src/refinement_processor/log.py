"""Structured logging: one JSON object per line on standard output."""

import json
from enum import StrEnum


class LogEvent(StrEnum):
    PROCESSOR_STARTED = "processor_started"
    QUERY_STARTED = "query_started"
    QUERY_TERMINATED = "query_terminated"
    ARCHIVE_QUERY_FAILED = "archive_query_failed"
    PROCESSOR_STOPPING = "processor_stopping"


def log_event(event: LogEvent, **fields: str) -> None:
    # json.dumps escapes quotes and newlines, so an untrusted value cannot forge a second line.
    print(json.dumps({"event": event, **fields}), flush=True)
