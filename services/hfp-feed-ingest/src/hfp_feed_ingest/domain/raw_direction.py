"""The Direction as the HFP payload spells it, before `normalize` turns it into 0 or 1."""

from enum import StrEnum


class RawDirection(StrEnum):
    ONE = "1"
    TWO = "2"
