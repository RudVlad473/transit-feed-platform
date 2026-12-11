"""The kinds of report the HFP topic names."""

from enum import StrEnum


class EventType(StrEnum):
    """The event types the platform takes. Each value is the payload's wrapper key."""

    POSITION_REPORT = "VP"
    # Entering a Stop's radius, which a Vehicle passing it also does: no Arrival, and the glossary
    # has no other word for it.
    ARR = "ARR"
    ARRIVAL = "ARS"
    DEPARTURE = "DEP"


class IgnoredEventType(StrEnum):
    """HFP event types outside the platform's scope: a message of one is Ignored."""

    DUE = "DUE"
    PDE = "PDE"
    PAS = "PAS"
    WAIT = "WAIT"
    DOO = "DOO"
    DOC = "DOC"
    TLR = "TLR"
    TLA = "TLA"
    DA = "DA"
    DOUT = "DOUT"
    BA = "BA"
    BOUT = "BOUT"
    VJA = "VJA"
    VJOUT = "VJOUT"
