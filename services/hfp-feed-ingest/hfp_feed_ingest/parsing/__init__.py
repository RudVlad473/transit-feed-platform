"""Boundary data enters the process here, parsed over its whole shape (Constitution Section 1).

A parse function returns the parsed model or a ParseFailure naming why. These reasons are not the
Phase 2 `Rejected` outcome: they are what the entry point logs before it drops a message.
"""

from dataclasses import dataclass
from enum import StrEnum


class FailureReason(StrEnum):
    JSON_DECODE_ERROR = "json_decode_error"
    MISSING_WRAPPER = "missing_wrapper"
    INVALID_PAYLOAD = "invalid_payload"
    PAYLOAD_TOO_LARGE = "payload_too_large"
    UNSUPPORTED_EVENT_TYPE = "unsupported_event_type"
    INVALID_TOPIC = "invalid_topic"


@dataclass(frozen=True)
class ParseFailure:
    reason: FailureReason
