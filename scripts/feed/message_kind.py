"""The kinds of message a scenario holds; the value is the `kind` a scenario file writes."""

from enum import StrEnum


class MessageKind(StrEnum):
    POSITION_REPORT = "position_report"
    STOP_REPORT = "stop_report"
    REPEAT = "repeat"
    RAW = "raw"
