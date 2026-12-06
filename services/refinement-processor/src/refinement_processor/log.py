"""Structured logging: one JSON object per line on standard output (DEFAULTS C-033)."""

from enum import StrEnum


class LogEvent(StrEnum):
    PROCESSOR_STARTED = "processor_started"
    QUERY_STARTED = "query_started"
    QUERY_TERMINATED = "query_terminated"
    PROCESSOR_STOPPING = "processor_stopping"


def log_event(event: LogEvent, **fields: str) -> None:
    """Stub: writes nothing yet."""
