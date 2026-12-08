"""The feed emulator's scenario: its model, parser and rendering to MQTT messages.

A scenario is the only thing the publisher reads. `contracts/scenario.schema.json` is
generated from `Scenario`; the two rules a JSON Schema cannot say, unique report ids and a repeat
naming an earlier report, hold only here.
"""

import json
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from enum import StrEnum
from typing import Annotated, Literal, Self, assert_never

from pydantic import BaseModel, ConfigDict, Field, model_validator

# One day and one hour: far past any use, and low enough that no accepted value overflows a
# datetime or a sleep.
MAX_SECONDS_BEFORE_START = 86400
MAX_WAIT_SECONDS = 3600

# The topic levels the platform does not test: route, direction, headsign, start time, next stop.
_UNTESTED_TOPIC_LEVELS = "1069/1/Emulator/00:00/0"


class Mode(StrEnum):
    BUS = "bus"
    TRAM = "tram"
    TRAIN = "train"
    METRO = "metro"
    FERRY = "ferry"


class RawDirection(StrEnum):
    ONE = "1"
    TWO = "2"


class MessageKind(StrEnum):
    POSITION_REPORT = "position_report"
    STOP_REPORT = "stop_report"
    REPEAT = "repeat"
    RAW = "raw"


class StopEvent(StrEnum):
    ARRIVAL = "arrival"
    RADIUS_ENTRY = "radius_entry"
    DEPARTURE = "departure"


class _Strict(BaseModel):
    model_config = ConfigDict(strict=True, frozen=True, extra="forbid", allow_inf_nan=False)


class Vehicle(_Strict):
    """A Vehicle's identity and Mode, as the topic carries them."""

    operator_id: Annotated[str, Field(pattern=r"^[0-9]{4}$")]
    vehicle_number: Annotated[str, Field(pattern=r"^[0-9]{5}$")]
    mode: Mode


WaitSeconds = Annotated[
    float,
    Field(ge=0, le=MAX_WAIT_SECONDS, description="Seconds to wait before publishing the message."),
]


EventSecondsBeforeStart = Annotated[
    float,
    Field(
        ge=0,
        le=MAX_SECONDS_BEFORE_START,
        description="Event time, as seconds before the moment the publishing starts.",
    ),
]


class PositionReport(_Strict):
    """A Position report. `id` only lets a later repeat name it and is not published."""

    kind: Literal[MessageKind.POSITION_REPORT]
    id: Annotated[str, Field(min_length=1)]
    wait_seconds: WaitSeconds = 0
    vehicle: Vehicle
    event_seconds_before_start: EventSecondsBeforeStart
    latitude: float | None
    longitude: float | None
    raw_delay_seconds: Annotated[
        int | None, Field(description="Published as `dl`: negative when the Vehicle is late.")
    ] = None
    raw_direction: Annotated[RawDirection | None, Field(description="Published as `dir`.")] = None
    operating_contractor_id: Annotated[int | None, Field(description="Published as `oper`.")] = None
    designation: Annotated[str | None, Field(description="Published as `desi`.")] = None


class StopReport(_Strict):
    """An Arrival, a Departure or a Vehicle entering a Stop's radius."""

    kind: Literal[MessageKind.STOP_REPORT]
    wait_seconds: WaitSeconds = 0
    vehicle: Vehicle
    stop_event: StopEvent
    stop_id: Annotated[int, Field(description="Published as `stop`.")]
    event_seconds_before_start: EventSecondsBeforeStart
    latitude: float | None
    longitude: float | None


class Repeat(_Strict):
    """An earlier Position report sent again, byte for byte."""

    kind: Literal[MessageKind.REPEAT]
    wait_seconds: WaitSeconds = 0
    repeats: Annotated[str, Field(description="The `id` of an earlier position_report.")]


class RawMessage(_Strict):
    """Any text under a Vehicle's valid topic, for a malformed message."""

    kind: Literal[MessageKind.RAW]
    wait_seconds: WaitSeconds = 0
    vehicle: Vehicle
    stop_event: Annotated[
        StopEvent | None,
        Field(description="The topic's event type; without it, that of a Position report."),
    ] = None
    payload: str


Message = Annotated[PositionReport | StopReport | Repeat | RawMessage, Field(discriminator="kind")]


class Scenario(_Strict):
    """Messages the feed emulator publishes, in list order."""

    model_config = ConfigDict(
        json_schema_extra={
            "$schema": "https://json-schema.org/draft/2020-12/schema",
            "$id": "urn:transitfeed:contracts:scenario",
        }
    )

    messages: tuple[Message, ...]

    @model_validator(mode="after")
    def _repeats_name_an_earlier_report(self) -> Self:
        report_ids: set[str] = set()
        for position, message in enumerate(self.messages):
            match message:
                case PositionReport():
                    if message.id in report_ids:
                        raise ValueError(f"messages[{position}]: id {message.id!r} is used twice")
                    report_ids.add(message.id)
                case Repeat():
                    if message.repeats not in report_ids:
                        raise ValueError(
                            f"messages[{position}]: {message.repeats!r} repeats no earlier report"
                        )
                case StopReport() | RawMessage():
                    pass
                case unreachable:
                    assert_never(unreachable)
        return self


@dataclass(frozen=True)
class PublishedMessage:
    wait_seconds: float
    topic: str
    payload: bytes


def parse_scenario(raw: bytes) -> Scenario:
    """Raise pydantic's `ValidationError` on anything that is not a whole, valid scenario."""
    return Scenario.model_validate_json(raw)


def render_scenario(scenario: Scenario, publish_start: datetime) -> list[PublishedMessage]:
    rendered: list[PublishedMessage] = []
    reports: dict[str, tuple[str, bytes]] = {}
    for message in scenario.messages:
        match message:
            case PositionReport():
                event_type = _wire_event_type(None)
                topic = _topic(message.vehicle, event_type)
                payload = _payload(event_type, _position_fields(message, publish_start))
                reports[message.id] = (topic, payload)
            case StopReport():
                event_type = _wire_event_type(message.stop_event)
                topic = _topic(message.vehicle, event_type)
                payload = _payload(event_type, _stop_fields(message, publish_start))
            case Repeat():
                topic, payload = reports[message.repeats]
            case RawMessage():
                topic = _topic(message.vehicle, _wire_event_type(message.stop_event))
                payload = message.payload.encode()
            case unreachable:
                assert_never(unreachable)
        rendered.append(PublishedMessage(message.wait_seconds, topic, payload))
    return rendered


def scenario_schema() -> str:
    return json.dumps(Scenario.model_json_schema(), indent=2) + "\n"


def _wire_event_type(stop_event: StopEvent | None) -> str:
    """The topic level; the payload's wrapper is the same word in capitals."""
    match stop_event:
        case None:
            return "vp"
        case StopEvent.ARRIVAL:
            return "ars"
        case StopEvent.RADIUS_ENTRY:
            return "arr"
        case StopEvent.DEPARTURE:
            return "dep"
        case unreachable:
            assert_never(unreachable)


def _topic(vehicle: Vehicle, event_type: str) -> str:
    return (
        f"/hfp/v2/journey/ongoing/{event_type}/{vehicle.mode}/{vehicle.operator_id}"
        f"/{vehicle.vehicle_number}/{_UNTESTED_TOPIC_LEVELS}"
    )


def _payload(event_type: str, fields: dict[str, object]) -> bytes:
    document = {event_type.upper(): fields}
    return json.dumps(document, ensure_ascii=False, separators=(",", ":")).encode()


def _wire_instant(publish_start: datetime, seconds_before_start: float) -> str:
    instant = publish_start.astimezone(UTC) - timedelta(seconds=seconds_before_start)
    return instant.isoformat(timespec="milliseconds").replace("+00:00", "Z")


def _position_fields(report: PositionReport, publish_start: datetime) -> dict[str, object]:
    optional = {
        "dl": report.raw_delay_seconds,
        "oper": report.operating_contractor_id,
        "dir": report.raw_direction,
        "desi": report.designation,
    }
    return {
        "tst": _wire_instant(publish_start, report.event_seconds_before_start),
        "lat": report.latitude,
        "long": report.longitude,
    } | {name: value for name, value in optional.items() if value is not None}


def _stop_fields(report: StopReport, publish_start: datetime) -> dict[str, object]:
    # The scheduled time is the Event time: a scenario's Vehicle is on schedule.
    event_time = _wire_instant(publish_start, report.event_seconds_before_start)
    scheduled = "ttdep" if report.stop_event is StopEvent.DEPARTURE else "ttarr"
    return {
        "tst": event_time,
        "lat": report.latitude,
        "long": report.longitude,
        "stop": report.stop_id,
        scheduled: event_time,
    }
