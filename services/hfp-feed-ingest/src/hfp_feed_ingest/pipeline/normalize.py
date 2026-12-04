"""The `normalize` stage: the one place conversion happens (domain ADR 0003).

Delay is positive-is-late, Direction is 0 or 1, instants are UTC. No later stage converts again.
"""

from collections.abc import Callable
from datetime import UTC, datetime
from typing import Literal, assert_never

from hfp_feed_ingest.generated.events import VehiclePosition
from hfp_feed_ingest.pipeline.accept import Accepted

Clock = Callable[[], datetime]


def normalize(accepted: Accepted, clock: Clock) -> VehiclePosition:
    """Merge the topic descriptors and the payload into one VehiclePosition.

    The Vehicle identity comes from the topic only, never from the payload's `oper` (ADR 0001).
    """
    descriptors = accepted.descriptors
    payload = accepted.payload
    raw_direction = payload.raw_direction
    return VehiclePosition(
        operator_id=descriptors.operator_id,
        vehicle_number=descriptors.vehicle_number,
        mode=descriptors.mode.value,
        event_time=payload.tst.astimezone(UTC),
        ingest_time=clock().astimezone(UTC),
        operating_contractor_id=payload.operating_contractor_id,
        route_id=descriptors.route_id,
        designation=payload.desi,
        direction=None if raw_direction is None else normalize_direction(raw_direction),
        headsign=descriptors.headsign,
        operating_day=payload.oday,
        start_time=payload.start,
        stop_id=None if payload.stop is None else str(payload.stop),
        latitude=payload.lat,
        longitude=payload.long,
        heading_degrees=payload.hdg,
        speed_ms=payload.spd,
        delay_seconds=normalize_delay(payload.raw_delay_seconds),
    )


def normalize_delay(raw_delay_seconds: int | None) -> int | None:
    """Flip the sign of the wire `dl`; unknown stays unknown and is never 0."""
    return None if raw_delay_seconds is None else -raw_delay_seconds


def normalize_direction(raw_direction: Literal["1", "2"]) -> int:
    match raw_direction:
        case "1":
            return 0
        case "2":
            return 1
        case unreachable:
            assert_never(unreachable)
