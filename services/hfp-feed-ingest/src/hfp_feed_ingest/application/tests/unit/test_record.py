"""record: the one send of a VehiclePosition or a StopEvent, under the Vehicle's key."""

from hfp_feed_ingest.application.accept import Accepted, AcceptedStopEvent, accept
from hfp_feed_ingest.application.normalize import normalize, normalize_stop
from hfp_feed_ingest.application.record import record, record_stop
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
