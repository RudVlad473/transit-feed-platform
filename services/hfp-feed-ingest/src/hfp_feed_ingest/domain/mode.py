"""The transport modes the HFP topic names."""

from enum import StrEnum


class Mode(StrEnum):
    BUS = "bus"
    TRAM = "tram"
    TRAIN = "train"
    METRO = "metro"
    FERRY = "ferry"


class IgnoredMode(StrEnum):
    """Modes HSL sends that the platform does not map: a message of one is Ignored."""

    UBUS = "ubus"
    ROBOT = "robot"
