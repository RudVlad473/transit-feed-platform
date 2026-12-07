"""The HFP payload: UTF-8 compact JSON with one wrapper key, the event type in capitals.

Wire names survive only as aliases (Constitution, Glossary pairs): `dir` is `raw_direction`,
`dl` is `raw_delay_seconds` and `oper` is `operating_contractor_id`. Fields the HSL page lists but
the platform does not carry (`acc`, `odo`, `veh`, `route`, ...) are ignored, so a field HSL adds
later does not break parsing. Types are strict: a string `dl` is a failure, not a coerced number.
"""

from datetime import UTC, date, datetime
from typing import Annotated, Literal, assert_never

from pydantic import (
    AfterValidator,
    AwareDatetime,
    BaseModel,
    ConfigDict,
    Field,
    JsonValue,
    TypeAdapter,
    ValidationError,
)

from hfp_feed_ingest.domain.event_type import EventType
from hfp_feed_ingest.domain.parse_failure import FailureReason, ParseFailure
from hfp_feed_ingest.settings import MAX_PAYLOAD_BYTES

# The event log's integer fields are Avro `int`, which is 32 bits (schemas/VehiclePosition.avsc).
Int32 = Annotated[int, Field(ge=-2147483648, le=2147483647)]
# The record stores the negation of `dl`, so its lowest value is one above int32's.
NegatableInt32 = Annotated[int, Field(ge=-2147483647, le=2147483647)]


def _require_utc_instant(value: datetime) -> datetime:
    """Refuse an instant near year 1 or 9999 that its offset moves out of range in UTC."""
    try:
        value.astimezone(UTC)
    except OverflowError:
        raise ValueError("the instant is out of range in UTC") from None
    return value


UtcInstant = Annotated[AwareDatetime, AfterValidator(_require_utc_instant)]


class JourneyPayload(BaseModel):
    """What a Position report and a stop report both carry."""

    model_config = ConfigDict(strict=True, frozen=True, allow_inf_nan=False)

    tst: UtcInstant
    raw_direction: Annotated[Literal["1", "2"] | None, Field(alias="dir")] = None
    raw_delay_seconds: Annotated[NegatableInt32 | None, Field(alias="dl")] = None
    operating_contractor_id: Annotated[Int32 | None, Field(alias="oper")] = None
    desi: str | None = None
    lat: float | None = None
    long: float | None = None
    oday: date | None = None
    start: str | None = None


class FeedPayload(JourneyPayload):
    tsi: int | None = None
    spd: float | None = None
    hdg: Int32 | None = None
    # The HSL page types `stop` as a String; the live feed sends integers too (domain ADR 0003).
    stop: str | int | None = None


class StopPayload(JourneyPayload):
    """An `ARR`, `ARS` or `DEP` report, which is worth nothing without its Stop."""

    stop: Annotated[str, Field(min_length=1)] | int
    ttarr: UtcInstant | None = None
    ttdep: UtcInstant | None = None


_WRAPPER_CONFIG = ConfigDict(strict=True, frozen=True)


class _VpWrapper(BaseModel):
    model_config = _WRAPPER_CONFIG

    body: Annotated[FeedPayload, Field(alias=EventType.VP.value)]


class _ArrWrapper(BaseModel):
    model_config = _WRAPPER_CONFIG

    body: Annotated[StopPayload, Field(alias=EventType.ARR.value)]


class _ArsWrapper(BaseModel):
    model_config = _WRAPPER_CONFIG

    body: Annotated[StopPayload, Field(alias=EventType.ARS.value)]


class _DepWrapper(BaseModel):
    model_config = _WRAPPER_CONFIG

    body: Annotated[StopPayload, Field(alias=EventType.DEP.value)]


_JSON = TypeAdapter[JsonValue](JsonValue)


def parse_feed_payload(
    raw: bytes, event_type: EventType
) -> FeedPayload | StopPayload | ParseFailure:
    """Read the report under the wrapper of `event_type`, or name why it cannot be read.

    Three steps, so each named failure is told apart without reading pydantic's error details.
    Those details are typed `Any`, which `disallow_any_expr` forbids in this package. The payload
    is under 8 KiB, so parsing it twice costs nothing that matters.
    """
    if len(raw) > MAX_PAYLOAD_BYTES:
        return ParseFailure(FailureReason.PAYLOAD_TOO_LARGE)
    try:
        document = _JSON.validate_json(raw)
    except ValidationError:
        return ParseFailure(FailureReason.JSON_DECODE_ERROR)
    if not isinstance(document, dict):
        return ParseFailure(FailureReason.INVALID_PAYLOAD)
    if event_type.value not in document:
        return ParseFailure(FailureReason.MISSING_WRAPPER)
    try:
        return _unwrap(raw, event_type)
    except ValidationError:
        return ParseFailure(FailureReason.INVALID_PAYLOAD)


def _unwrap(raw: bytes, event_type: EventType) -> FeedPayload | StopPayload:
    match event_type:
        case EventType.VP:
            return _VpWrapper.model_validate_json(raw).body
        case EventType.ARR:
            return _ArrWrapper.model_validate_json(raw).body
        case EventType.ARS:
            return _ArsWrapper.model_validate_json(raw).body
        case EventType.DEP:
            return _DepWrapper.model_validate_json(raw).body
        case unreachable:
            assert_never(unreachable)
