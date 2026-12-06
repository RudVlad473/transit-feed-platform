"""Why a message was not accepted, returned by a parse function as a value."""

from dataclasses import dataclass
from enum import StrEnum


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
