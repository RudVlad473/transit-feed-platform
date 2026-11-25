"""The HFP MQTT topic, parsed over its whole shape.

Level positions are the ones SPIKE-01 read off live topics (docs/spikes/C-015-ingest-libraries.md)
and the HSL page lists: splitting on `/` gives a leading empty string, then `hfp`, `v2`, the
journey type, the temporal type, the event type (5), the transport mode (6), `operator_id` (7),
`vehicle_number` (8), `route_id`, `direction_id`, `headsign`, `start_time` and `next_stop`.
"""

from enum import StrEnum
from typing import Annotated

from pydantic import BaseModel, ConfigDict, StringConstraints

from hfp_feed_ingest.parsing import FailureReason, ParseFailure

EVENT_TYPE_LEVEL = 5
MODE_LEVEL = 6
OPERATOR_ID_LEVEL = 7
VEHICLE_NUMBER_LEVEL = 8
ROUTE_ID_LEVEL = 9
HEADSIGN_LEVEL = 11
START_TIME_LEVEL = 12
NEXT_STOP_LEVEL = 13
MINIMUM_LEVELS = NEXT_STOP_LEVEL + 1


class EventType(StrEnum):
    VP = "VP"
    ARR = "ARR"
    DEP = "DEP"


class Mode(StrEnum):
    BUS = "bus"
    TRAM = "tram"
    TRAIN = "train"
    METRO = "metro"
    FERRY = "ferry"


class TopicDescriptors(BaseModel):
    """What only the topic carries, plus the Vehicle identity (domain ADR 0001)."""

    model_config = ConfigDict(frozen=True)

    event_type: EventType
    mode: Mode
    # The HSL page: operator ids are exactly 4 digits and vehicle numbers exactly 5 on the topic.
    operator_id: Annotated[str, StringConstraints(pattern=r"^\d{4}$")]
    vehicle_number: Annotated[str, StringConstraints(pattern=r"^\d{5}$")]
    route_id: str | None
    headsign: str | None
    start_time: str | None
    next_stop: str | None


def parse_topic(topic: str) -> TopicDescriptors | ParseFailure:
    levels = topic.split("/")
    if len(levels) < MINIMUM_LEVELS or levels[:5] != ["", "hfp", "v2", "journey", "ongoing"]:
        return ParseFailure(FailureReason.INVALID_TOPIC)
    event_type = EventType.__members__.get(levels[EVENT_TYPE_LEVEL].upper())
    if event_type is None:
        return ParseFailure(FailureReason.UNSUPPORTED_EVENT_TYPE)
    try:
        return TopicDescriptors(
            event_type=event_type,
            mode=Mode(levels[MODE_LEVEL]),
            operator_id=levels[OPERATOR_ID_LEVEL],
            vehicle_number=levels[VEHICLE_NUMBER_LEVEL],
            route_id=_absent_if_empty(levels[ROUTE_ID_LEVEL]),
            headsign=_absent_if_empty(levels[HEADSIGN_LEVEL]),
            start_time=_absent_if_empty(levels[START_TIME_LEVEL]),
            next_stop=_absent_if_empty(levels[NEXT_STOP_LEVEL]),
        )
    except ValueError:
        # An unknown mode raises ValueError; pydantic's ValidationError is a ValueError too.
        return ParseFailure(FailureReason.INVALID_TOPIC)


def _absent_if_empty(level: str) -> str | None:
    return None if level == "" else level
