"""The HFP payload (UTF-8 compact JSON with one wrapper key, `VP` for a Position report).

Wire names survive only as aliases (Constitution, Glossary pairs): `dir` is `raw_direction`,
`dl` is `raw_delay_seconds` and `oper` is `operating_contractor_id`. Fields the HSL page lists but
the platform does not carry (`acc`, `odo`, `veh`, `route`, ...) are ignored, so a field HSL adds
later does not break parsing. Types are strict: a string `dl` is a failure, not a coerced number.
"""

from datetime import UTC, date, datetime
from typing import Annotated, Literal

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

from hfp_feed_ingest.domain.parse_failure import FailureReason, ParseFailure
from hfp_feed_ingest.settings import MAX_PAYLOAD_BYTES

WRAPPER_KEY = "VP"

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


class FeedPayload(BaseModel):
    model_config = ConfigDict(strict=True, frozen=True, allow_inf_nan=False)

    tst: Annotated[AwareDatetime, AfterValidator(_require_utc_instant)]
    raw_direction: Annotated[Literal["1", "2"] | None, Field(alias="dir")] = None
    raw_delay_seconds: Annotated[NegatableInt32 | None, Field(alias="dl")] = None
    operating_contractor_id: Annotated[Int32 | None, Field(alias="oper")] = None
    desi: str | None = None
    tsi: int | None = None
    spd: float | None = None
    hdg: Int32 | None = None
    lat: float | None = None
    long: float | None = None
    oday: date | None = None
    start: str | None = None
    # The HSL page types `stop` as a String; the live feed sends an integer for most messages.
    stop: str | int | None = None


class FeedPayloadWrapper(BaseModel):
    model_config = ConfigDict(strict=True, frozen=True)

    vp: Annotated[FeedPayload, Field(alias=WRAPPER_KEY)]


_JSON = TypeAdapter[JsonValue](JsonValue)


def parse_feed_payload(raw: bytes) -> FeedPayload | ParseFailure:
    """Three steps, so each named failure is told apart without reading pydantic's error details.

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
    if WRAPPER_KEY not in document:
        return ParseFailure(FailureReason.MISSING_WRAPPER)
    try:
        return FeedPayloadWrapper.model_validate_json(raw).vp
    except ValidationError:
        return ParseFailure(FailureReason.INVALID_PAYLOAD)
