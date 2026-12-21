"""The `normalize` stage: the one place conversion happens (domain ADR 0003).

Delay is positive-is-late, Direction is 0 or 1, instants are UTC. No later stage converts again.
"""

from datetime import UTC
from typing import assert_never

from hfp_feed_ingest.application.accept import Accepted, AcceptedStopEvent
from hfp_feed_ingest.application.ports.outbound import GetTimePort
from hfp_feed_ingest.domain.event_type import EventType
from hfp_feed_ingest.domain.raw_direction import RawDirection
from hfp_feed_ingest.generated.events import StopEvent, VehiclePosition
from hfp_feed_ingest.settings import MAX_ABS_DELAY_SECONDS


def normalize(accepted: Accepted, clock: GetTimePort) -> VehiclePosition:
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
        event_time=payload.event_time.astimezone(UTC),
        ingest_time=clock().astimezone(UTC),
        operating_contractor_id=payload.operating_contractor_id,
        route_id=descriptors.route_id,
        designation=payload.designation,
        direction=None if raw_direction is None else normalize_direction(raw_direction),
        headsign=descriptors.headsign,
        operating_day=payload.operating_day,
        start_time=payload.start_time,
        stop_id=None if payload.stop_id is None else str(payload.stop_id),
        latitude=payload.latitude,
        longitude=payload.longitude,
        heading_degrees=payload.heading_degrees,
        speed_ms=payload.speed_ms,
        delay_seconds=normalize_delay(payload.raw_delay_seconds),
    )


def normalize_stop(accepted: AcceptedStopEvent, clock: GetTimePort) -> StopEvent:
    """Normalize a stop report; a Departure is scheduled by the departure's time, the
    others by the arrival's."""
    descriptors = accepted.descriptors
    payload = accepted.payload
    raw_direction = payload.raw_direction
    scheduled = (
        payload.scheduled_departure_time
        if descriptors.event_type is EventType.DEPARTURE
        else payload.scheduled_arrival_time
    )
    return StopEvent(
        event_type=descriptors.event_type.value,
        operator_id=descriptors.operator_id,
        vehicle_number=descriptors.vehicle_number,
        mode=descriptors.mode.value,
        stop_id=str(payload.stop_id),
        event_time=payload.event_time.astimezone(UTC),
        ingest_time=clock().astimezone(UTC),
        operating_contractor_id=payload.operating_contractor_id,
        route_id=descriptors.route_id,
        designation=payload.designation,
        direction=None if raw_direction is None else normalize_direction(raw_direction),
        headsign=descriptors.headsign,
        operating_day=payload.operating_day,
        start_time=payload.start_time,
        scheduled_time=None if scheduled is None else scheduled.astimezone(UTC),
        delay_seconds=normalize_delay(payload.raw_delay_seconds),
        latitude=payload.latitude,
        longitude=payload.longitude,
    )


def normalize_delay(raw_delay_seconds: int | None) -> int | None:
    """Flip the sign of the wire `dl`; unknown stays unknown and is never 0.

    A value beyond the bound is unknown too: the report is still a good position (ING-04).
    """
    if raw_delay_seconds is None or abs(raw_delay_seconds) > MAX_ABS_DELAY_SECONDS:
        return None
    return -raw_delay_seconds


def normalize_direction(raw_direction: RawDirection) -> int:
    match raw_direction:
        case RawDirection.ONE:
            return 0
        case RawDirection.TWO:
            return 1
        case unreachable:
            assert_never(unreachable)
