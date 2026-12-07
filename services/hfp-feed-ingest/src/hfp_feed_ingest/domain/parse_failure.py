"""Why a message was not accepted, returned by a parse function as a value."""

from dataclasses import dataclass
from enum import StrEnum


class FailureReason(StrEnum):
    """Why a message is Rejected and sent to `hfp.dlq.v1`.

    The value is the dead-letter record's `reason` header, which is stored: never rename one.
    """

    JSON_DECODE_ERROR = "json_decode_error"
    MISSING_WRAPPER = "missing_wrapper"
    INVALID_PAYLOAD = "invalid_payload"
    PAYLOAD_TOO_LARGE = "payload_too_large"
    INVALID_TOPIC = "invalid_topic"
    DELAY_OUT_OF_BOUNDS = "delay_out_of_bounds"


@dataclass(frozen=True)
class ParseFailure:
    reason: FailureReason
