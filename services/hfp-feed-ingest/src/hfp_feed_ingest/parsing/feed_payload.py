"""The HFP payload (UTF-8 compact JSON with one wrapper key, `VP` for a Position report).

Wire names survive only as aliases (Constitution, Glossary pairs): `dir` is `raw_direction`,
`dl` is `raw_delay_seconds` and `oper` is `operating_contractor_id`. Fields the HSL page lists but
the platform does not carry (`acc`, `odo`, `veh`, `route`, ...) are ignored, so a field HSL adds
later does not break parsing. Types are strict: a string `dl` is a failure, not a coerced number.
"""

from datetime import date
from typing import Annotated, Literal

from pydantic import (
    AwareDatetime,
    BaseModel,
    ConfigDict,
    Field,
    JsonValue,
    TypeAdapter,
    ValidationError,
)

from hfp_feed_ingest.parsing import FailureReason, ParseFailure

WRAPPER_KEY = "VP"

# A compact VP payload is about 400 bytes; the cap leaves room for fields HSL adds (T-01-18).
MAX_PAYLOAD_BYTES = 8192


class FeedPayload(BaseModel):
    model_config = ConfigDict(strict=True, frozen=True)

    tst: AwareDatetime
    raw_direction: Annotated[Literal["1", "2"] | None, Field(alias="dir")] = None
    raw_delay_seconds: Annotated[int | None, Field(alias="dl")] = None
    operating_contractor_id: Annotated[int | None, Field(alias="oper")] = None
    desi: str | None = None
    tsi: int | None = None
    spd: float | None = None
    hdg: int | None = None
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
