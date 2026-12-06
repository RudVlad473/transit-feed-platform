"""The kinds of report the HFP topic names."""

from enum import StrEnum


class EventType(StrEnum):
    VP = "VP"
    ARR = "ARR"
    DEP = "DEP"
