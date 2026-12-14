"""The topics the processor reads and writes."""

from enum import StrEnum


class Topic(StrEnum):
    RAW = "hfp.vehicle-position.v1"
    CLEAN = "hfp.vehicle-position.clean.v1"
    STOP_EVENT = "hfp.stop-event.v1"
