"""The transport modes the HFP topic names."""

from enum import StrEnum


class Mode(StrEnum):
    BUS = "bus"
    TRAM = "tram"
    TRAIN = "train"
    METRO = "metro"
    FERRY = "ferry"
