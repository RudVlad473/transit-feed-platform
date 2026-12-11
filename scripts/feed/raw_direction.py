"""The direction of a trip as HFP publishes it in `dir`, kept raw."""

from enum import StrEnum


class RawDirection(StrEnum):
    ONE = "1"
    TWO = "2"
