"""The HFP MQTT topic, parsed over its whole shape.

Level positions come from live topics (docs/spikes/C-015-ingest-libraries.md) and the HSL page;
the topic's leading `/` makes level 0 empty.
"""

from enum import IntEnum
from typing import Annotated

from pydantic import BaseModel, ConfigDict, StringConstraints

from hfp_feed_ingest.domain.event_type import EventType, IgnoredEventType
from hfp_feed_ingest.domain.mode import IgnoredMode, Mode
from hfp_feed_ingest.domain.parse_failure import FailureReason, ParseFailure


class Level(IntEnum):
    """Zero-based positions in the topic split on `/`."""

    EVENT_TYPE = 5
    MODE = 6
    OPERATOR_ID = 7
    VEHICLE_NUMBER = 8
    ROUTE_ID = 9
    HEADSIGN = 11
    START_TIME = 12
    NEXT_STOP = 13


MINIMUM_LEVELS = Level.NEXT_STOP + 1
ONGOING_JOURNEY_PREFIX = ["", "hfp", "v2", "journey", "ongoing"]


# The topic spells event types in lowercase (`vp`), the payload wrapper in uppercase (`VP`).
_EVENT_TYPE_BY_TOPIC_LEVEL = {event_type.value.lower(): event_type for event_type in EventType}
_IGNORED_TYPE_BY_TOPIC_LEVEL = {
    event_type.value.lower(): event_type for event_type in IgnoredEventType
}


class TopicDescriptors(BaseModel):
    """What only the topic carries, plus the Vehicle identity (domain ADR 0001)."""

    model_config = ConfigDict(frozen=True)

    event_type: EventType
    mode: Mode
    # The HSL page: operator ids are exactly 4 digits and vehicle numbers exactly 5 on the topic.
    operator_id: Annotated[str, StringConstraints(pattern=r"^[0-9]{4}$")]
    vehicle_number: Annotated[str, StringConstraints(pattern=r"^[0-9]{5}$")]
    route_id: str | None
    headsign: str | None
    start_time: str | None
    next_stop: str | None


def parse_topic(topic: str) -> TopicDescriptors | IgnoredEventType | IgnoredMode | ParseFailure:
    """A topic of an unwanted event type or an unmapped mode gives that value, and its later levels
    are not read."""
    levels = topic.split("/")
    if (
        len(levels) < MINIMUM_LEVELS
        or levels[: len(ONGOING_JOURNEY_PREFIX)] != ONGOING_JOURNEY_PREFIX
    ):
        return ParseFailure(FailureReason.INVALID_TOPIC)
    ignored_type = _IGNORED_TYPE_BY_TOPIC_LEVEL.get(levels[Level.EVENT_TYPE])
    if ignored_type is not None:
        return ignored_type
    event_type = _EVENT_TYPE_BY_TOPIC_LEVEL.get(levels[Level.EVENT_TYPE])
    if event_type is None:
        return ParseFailure(FailureReason.INVALID_TOPIC)
    if levels[Level.MODE] in IgnoredMode:
        return IgnoredMode(levels[Level.MODE])
    try:
        return TopicDescriptors(
            event_type=event_type,
            mode=Mode(levels[Level.MODE]),
            operator_id=levels[Level.OPERATOR_ID],
            vehicle_number=levels[Level.VEHICLE_NUMBER],
            route_id=_absent_if_empty(levels[Level.ROUTE_ID]),
            headsign=_absent_if_empty(levels[Level.HEADSIGN]),
            start_time=_absent_if_empty(levels[Level.START_TIME]),
            next_stop=_absent_if_empty(levels[Level.NEXT_STOP]),
        )
    except ValueError:
        # An unknown mode raises ValueError; pydantic's ValidationError is a ValueError too.
        return ParseFailure(FailureReason.INVALID_TOPIC)


def _absent_if_empty(level: str) -> str | None:
    return None if level == "" else level
