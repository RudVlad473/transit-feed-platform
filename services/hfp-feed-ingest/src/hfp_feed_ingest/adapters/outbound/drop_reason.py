"""Why the event log did not send a record: the `reason` of its log line."""

from enum import StrEnum


class DropReason(StrEnum):
    QUEUE_FULL = "queue_full"
    SERIALIZATION_FAILED = "serialization_failed"
