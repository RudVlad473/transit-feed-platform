"""normalize: the sign, direction and instant conversions of domain ADR 0003.

The -57, 0 and 84 values and the direction values "1" and "2" are the ones CONVENTIONS names.
"""

from datetime import UTC, date, datetime

import pytest

from hfp_feed_ingest.application.accept import Accepted, AcceptedStopEvent, accept
from hfp_feed_ingest.application.normalize import (
    normalize,
    normalize_delay,
    normalize_direction,
    normalize_stop,
)
from hfp_feed_ingest.domain.raw_direction import RawDirection
from hfp_feed_ingest.domain.record_key import record_key
from hfp_feed_ingest.generated.events import StopEvent, VehiclePosition
from hfp_feed_ingest.tests.hsl_example import (
    FIXED_NOW,
    example_payload,
    example_payload_without,
    example_stop_payload,
    example_stop_topic,
    example_topic,
    fixed_clock,
)


def normalized(payload: bytes) -> VehiclePosition:
    accepted = accept(example_topic(), payload)
    assert isinstance(accepted, Accepted)
    return normalize(accepted, fixed_clock)


@pytest.mark.parametrize(
    ("raw_delay_seconds", "delay_seconds"),
    [(-57, 57), (0, 0), (84, -84), (7200, -7200), (-7200, 7200)],
)
def test_normalize_delay_flips_the_sign(raw_delay_seconds: int, delay_seconds: int) -> None:
    delay = normalize_delay(raw_delay_seconds)

    assert delay == delay_seconds


@pytest.mark.parametrize("raw_delay_seconds", [7201, -7201])
def test_normalize_delay_beyond_the_bound_is_unknown(raw_delay_seconds: int) -> None:
    delay = normalize_delay(raw_delay_seconds)

    assert delay is None


def test_normalize_delay_keeps_zero_as_zero_not_absence() -> None:
    delay = normalize_delay(0)

    assert delay is not None


def test_normalize_delay_keeps_unknown_as_none() -> None:
    delay = normalize_delay(None)

    assert delay is None


@pytest.mark.parametrize(
    ("raw_direction", "direction"), [(RawDirection.ONE, 0), (RawDirection.TWO, 1)]
)
def test_normalize_direction_maps_one_and_two_to_zero_and_one(
    raw_direction: RawDirection, direction: int
) -> None:
    normalized_direction = normalize_direction(raw_direction)

    assert normalized_direction == direction


def test_normalize_carries_a_null_delay_as_none_not_zero() -> None:
    payload = example_payload(dl=None)

    position = normalized(payload)

    assert position.delay_seconds is None


def test_normalize_carries_a_missing_delay_as_none_not_zero() -> None:
    payload = example_payload_without("dl")

    position = normalized(payload)

    assert position.delay_seconds is None


def test_normalize_keeps_an_on_time_delay_of_zero_as_zero() -> None:
    payload = example_payload(dl=0)

    position = normalized(payload)

    assert position.delay_seconds == 0


def test_normalize_carries_null_latitude_and_longitude_as_none() -> None:
    position = normalized(example_payload(lat=None, long=None))

    assert position.latitude is None
    assert position.longitude is None


def test_normalize_keeps_zero_latitude_and_longitude() -> None:
    position = normalized(example_payload(lat=0.0, long=0))

    assert position.latitude == 0.0
    assert position.longitude == 0.0


def test_normalize_carries_a_missing_direction_as_none() -> None:
    payload = example_payload_without("dir")

    position = normalized(payload)

    assert position.direction is None


def test_normalize_turns_direction_two_into_one() -> None:
    payload = example_payload(dir="2")

    position = normalized(payload)

    assert position.direction == 1


def test_normalize_keeps_the_event_time_in_utc_whatever_offset_the_wire_has() -> None:
    position = normalized(example_payload(tst="2019-05-23T17:15:16.000+03:00"))

    assert position.event_time == datetime(2019, 5, 23, 14, 15, 16, tzinfo=UTC)
    assert position.event_time.utcoffset() == UTC.utcoffset(None)


def test_normalize_takes_the_ingest_time_from_the_injected_clock() -> None:
    payload = example_payload()

    position = normalized(payload)

    assert position.ingest_time == FIXED_NOW


def test_normalize_keeps_the_operating_day_and_start_time_helsinki_local() -> None:
    position = normalized(example_payload())

    assert position.operating_day == date(2019, 5, 23)
    assert position.start_time == "13:40"


@pytest.mark.parametrize(
    ("stop", "stop_id"),
    [(1130435, "1130435"), ("1130435", "1130435"), ("0123", "0123"), (None, None)],
)
def test_normalize_carries_the_stop_as_text_whatever_shape_the_wire_has(
    stop: int | str | None, stop_id: str | None
) -> None:
    payload = example_payload(stop=stop)

    position = normalized(payload)

    assert position.stop_id == stop_id


def test_normalize_takes_the_vehicle_identity_and_topic_levels_from_the_topic() -> None:
    position = normalized(example_payload(oper=12, veh=10))

    assert (position.operator_id, position.vehicle_number) == ("0055", "01216")
    assert position.operating_contractor_id == 12
    assert position.mode == "bus"
    assert position.route_id == "1069"
    assert position.headsign == "Malmi"


def test_normalize_gives_a_position_whose_record_key_is_the_topics_vehicle() -> None:
    position = normalized(example_payload())

    assert record_key(position.operator_id, position.vehicle_number) == "0055/01216"


def test_normalize_keeps_the_record_key_when_the_operating_contractor_differs() -> None:
    for operating_contractor_id in (12, 55, 6, 195):
        position = normalized(example_payload(oper=operating_contractor_id))

        assert record_key(position.operator_id, position.vehicle_number) == "0055/01216"
        assert position.operating_contractor_id == operating_contractor_id


def normalized_stop(level: str, payload: bytes) -> StopEvent:
    accepted = accept(example_stop_topic(level), payload)
    assert isinstance(accepted, AcceptedStopEvent)
    return normalize_stop(accepted, fixed_clock)


def test_normalize_stop_builds_the_stop_event_of_an_arrival_report() -> None:
    stop_event = normalized_stop("ars", example_stop_payload("ARS"))

    assert stop_event == StopEvent(
        event_type="ARS",
        operator_id="0055",
        vehicle_number="01216",
        operating_contractor_id=12,
        mode="bus",
        route_id="1069",
        designation="551",
        direction=0,
        headsign="Malmi",
        operating_day=date(2019, 5, 23),
        start_time="13:40",
        stop_id="1040129",
        event_time=datetime(2019, 5, 23, 14, 15, 16, tzinfo=UTC),
        ingest_time=datetime(2026, 11, 25, 12, 0, tzinfo=UTC),
        scheduled_time=datetime(2026, 12, 7, 18, 0, tzinfo=UTC),
        delay_seconds=-600,
        latitude=24.9435,
        longitude=60.1967,
    )


@pytest.mark.parametrize(
    ("level", "wrapper", "scheduled_time"),
    [
        ("arr", "ARR", datetime(2026, 12, 7, 18, 0, tzinfo=UTC)),
        ("ars", "ARS", datetime(2026, 12, 7, 18, 0, tzinfo=UTC)),
        ("dep", "DEP", datetime(2026, 12, 7, 18, 1, 30, tzinfo=UTC)),
    ],
)
def test_normalize_stop_takes_the_arrival_or_departure_schedule_by_event_type(
    level: str, wrapper: str, scheduled_time: datetime
) -> None:
    stop_event = normalized_stop(level, example_stop_payload(wrapper))

    assert stop_event.scheduled_time == scheduled_time


def test_normalize_stop_keeps_unknown_values_as_none() -> None:
    payload = example_stop_payload("DEP", without=("ttdep", "dl", "dir"))

    stop_event = normalized_stop("dep", payload)

    assert stop_event.scheduled_time is None
    assert stop_event.delay_seconds is None
    assert stop_event.direction is None
