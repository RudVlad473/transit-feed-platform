"""Why the processor leaves a report off the Clean event log."""

from enum import StrEnum


class DropReason(StrEnum):
    TOO_OLD = "too_old"
    DUPLICATE = "duplicate"
    NOT_NEWER = "not_newer"
    SAME_POSITION = "same_position"
    IMPOSSIBLE_JUMP = "impossible_jump"
    UNDECODABLE = "undecodable"
