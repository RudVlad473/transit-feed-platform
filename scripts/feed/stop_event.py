"""What a Stop report says happened at a Stop; the value is what a scenario file writes."""

from enum import StrEnum


class StopEvent(StrEnum):
    ARRIVAL = "arrival"
    RADIUS_ENTRY = "radius_entry"
    DEPARTURE = "departure"
