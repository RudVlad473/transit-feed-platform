"""The Modes of transport a scenario's Vehicle can have, spelled as HFP's topic spells them."""

from enum import StrEnum


class Mode(StrEnum):
    BUS = "bus"
    TRAM = "tram"
    TRAIN = "train"
    METRO = "metro"
    FERRY = "ferry"
