"""normalize: the sign, direction and instant conversions of domain ADR 0003.

The -57, 0 and 84 values and the direction values "1" and "2" are the ones CONVENTIONS names.
"""

from datetime import UTC, date, datetime
from typing import Literal

import pytest

from hfp_feed_ingest.application.accept import Accepted, accept
from hfp_feed_ingest.application.normalize import normalize, normalize_delay, normalize_direction
from hfp_feed_ingest.generated.events import VehiclePosition
from hfp_feed_ingest.tests.hsl_example import (
    FIXED_NOW,
    example_payload,
    example_payload_without,
    example_topic,
    fixed_clock,
)


def normalized(payload: bytes) -> VehiclePosition:
    accepted = accept(example_topic(), payload)
    assert isinstance(accepted, Accepted)
    return normalize(accepted, fixed_clock)


@pytest.mark.parametrize(
    ("raw_delay_seconds", "delay_seconds"),
    [(-57, 57), (0, 0), (84, -84), (7200, -7200), (-7201, 7201)],
)
def test_normalize_delay_flips_the_sign(raw_delay_seconds: int, delay_seconds: int) -> None:
    assert normalize_delay(raw_delay_seconds) == delay_seconds


def test_normalize_delay_keeps_zero_as_zero_not_absence() -> None:
    assert normalize_delay(0) is not None


def test_normalize_delay_keeps_unknown_as_none() -> None:
    assert normalize_delay(None) is None


@pytest.mark.parametrize(("raw_direction", "direction"), [("1", 0), ("2", 1)])
def test_normalize_direction_maps_one_and_two_to_zero_and_one(
    raw_direction: Literal["1", "2"], direction: int
) -> None:
    assert normalize_direction(raw_direction) == direction


def test_normalize_carries_a_null_dl_as_none_not_zero() -> None:
    assert normalized(example_payload(dl=None)).delay_seconds is None


def test_normalize_carries_a_missing_dl_as_none_not_zero() -> None:
    assert normalized(example_payload_without("dl")).delay_seconds is None


def test_normalize_keeps_an_on_time_dl_of_zero_as_zero() -> None:
    assert normalized(example_payload(dl=0)).delay_seconds == 0


def test_normalize_carries_null_latitude_and_longitude_as_none() -> None:
    position = normalized(example_payload(lat=None, long=None))

    assert position.latitude is None
    assert position.longitude is None


def test_normalize_keeps_zero_latitude_and_longitude() -> None:
    position = normalized(example_payload(lat=0.0, long=0))

    assert position.latitude == 0.0
    assert position.longitude == 0.0


def test_normalize_carries_a_missing_direction_as_none() -> None:
    assert normalized(example_payload_without("dir")).direction is None


def test_normalize_turns_direction_two_into_one() -> None:
    assert normalized(example_payload(dir="2")).direction == 1


def test_normalize_keeps_the_event_time_in_utc_whatever_offset_the_wire_has() -> None:
    position = normalized(example_payload(tst="2019-05-23T17:15:16.000+03:00"))

    assert position.event_time == datetime(2019, 5, 23, 14, 15, 16, tzinfo=UTC)
    assert position.event_time.utcoffset() == UTC.utcoffset(None)


def test_normalize_takes_the_ingest_time_from_the_injected_clock() -> None:
    assert normalized(example_payload()).ingest_time == FIXED_NOW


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
    assert normalized(example_payload(stop=stop)).stop_id == stop_id


def test_normalize_takes_the_vehicle_identity_and_topic_levels_from_the_topic() -> None:
    position = normalized(example_payload(oper=12, veh=10))

    assert (position.operator_id, position.vehicle_number) == ("0055", "01216")
    assert position.operating_contractor_id == 12
    assert position.mode == "bus"
    assert position.route_id == "1069"
    assert position.headsign == "Malmi"
