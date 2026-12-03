"""The types more than one module shares. No I/O, and no import from the project."""

from dataclasses import dataclass
from enum import StrEnum


class EventType(StrEnum):
    VP = "VP"
    ARR = "ARR"
    DEP = "DEP"


class Mode(StrEnum):
    BUS = "bus"
    TRAM = "tram"
    TRAIN = "train"
    METRO = "metro"
    FERRY = "ferry"


class FailureReason(StrEnum):
    """Reasons logged before a message is dropped; they are not a `Rejected` outcome."""

    JSON_DECODE_ERROR = "json_decode_error"
    MISSING_WRAPPER = "missing_wrapper"
    INVALID_PAYLOAD = "invalid_payload"
    PAYLOAD_TOO_LARGE = "payload_too_large"
    UNSUPPORTED_EVENT_TYPE = "unsupported_event_type"
    INVALID_TOPIC = "invalid_topic"


@dataclass(frozen=True)
class ParseFailure:
    reason: FailureReason


class LogEvent(StrEnum):
    BROKER_SELECTED = "broker_selected"
    MQTT_CONNECTED = "mqtt_connected"
    MQTT_DISCONNECTED = "mqtt_disconnected"
    PARSE_FAILURE = "parse_failure"
    RECORD_DROPPED = "record_dropped"
    DELIVERY_FAILED = "delivery_failed"


class DropReason(StrEnum):
    QUEUE_FULL = "queue_full"
    SERIALIZATION_FAILED = "serialization_failed"
