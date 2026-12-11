"""record: the key and the one send of a VehiclePosition or a StopEvent."""

from hfp_feed_ingest.application.accept import Accepted, AcceptedStopEvent, accept
from hfp_feed_ingest.application.normalize import normalize, normalize_stop
from hfp_feed_ingest.application.record import record, record_stop
from hfp_feed_ingest.domain.record_key import record_key
from hfp_feed_ingest.generated.events import StopEvent, VehiclePosition
from hfp_feed_ingest.tests.hsl_example import (
    example_payload,
    example_stop_payload,
    example_stop_topic,
    example_topic,
    fixed_clock,
)


def position() -> VehiclePosition:
    accepted = accept(example_topic(), example_payload())
    assert isinstance(accepted, Accepted)
    return normalize(accepted, fixed_clock)


def test_record_key_joins_operator_id_and_vehicle_number_with_a_slash() -> None:
    key = record_key("0055", "01216")

    assert key == "0055/01216"


def test_record_key_keeps_the_zero_padding() -> None:
    key = record_key("0012", "00007")

    assert key == "0012/00007"


def test_two_operators_with_the_same_vehicle_number_have_different_keys() -> None:
    other_operators_key = record_key("0012", "01216")

    key = record_key("0055", "01216")

    assert key != other_operators_key


def test_record_sends_the_vehicle_position_once_under_the_vehicle_key() -> None:
    sent: list[tuple[str, VehiclePosition]] = []
    vehicle_position = position()

    record(vehicle_position, lambda key, sent_position: sent.append((key, sent_position)))

    assert sent == [("0055/01216", vehicle_position)]


def test_record_stop_sends_the_stop_event_once_under_the_vehicle_key() -> None:
    accepted = accept(example_stop_topic("dep"), example_stop_payload("DEP"))
    assert isinstance(accepted, AcceptedStopEvent)
    stop_event = normalize_stop(accepted, fixed_clock)
    sent: list[tuple[str, StopEvent]] = []

    record_stop(stop_event, lambda key, sent_event: sent.append((key, sent_event)))

    assert sent == [("0055/01216", stop_event)]
