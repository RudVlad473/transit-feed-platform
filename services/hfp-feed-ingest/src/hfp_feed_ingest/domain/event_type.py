"""The kinds of report the HFP topic names."""

from enum import StrEnum


class EventType(StrEnum):
    VP = "VP"
    ARR = "ARR"
    ARS = "ARS"
    DEP = "DEP"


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
