"""The two topics the processor works between."""

from enum import StrEnum


class Topic(StrEnum):
    RAW = "hfp.vehicle-position.v1"
    CLEAN = "hfp.vehicle-position.clean.v1"
