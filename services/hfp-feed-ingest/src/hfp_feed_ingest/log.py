"""Structured logging: one JSON object per line on standard output (DEFAULTS C-033)."""

import json
from enum import StrEnum


class LogEvent(StrEnum):
    BROKER_SELECTED = "broker_selected"
    FLAG_UNREAD = "flag_unread"
    MQTT_CONNECTED = "mqtt_connected"
    MQTT_DISCONNECTED = "mqtt_disconnected"
    PARSE_FAILURE = "parse_failure"
    IGNORED = "ignored"
    RECORD_DROPPED = "record_dropped"
    DELIVERY_FAILED = "delivery_failed"


def log_event(event: LogEvent, **fields: str) -> None:
    # json.dumps escapes quotes and newlines, so an untrusted topic cannot forge a second line.
    print(json.dumps({"event": event, **fields}), flush=True)
