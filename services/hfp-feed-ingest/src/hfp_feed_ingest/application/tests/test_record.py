"""record: the key, the Avro dict, and the one send of a VehiclePosition."""

import json
from datetime import UTC, date, datetime

from hfp_feed_ingest.application.accept import Accepted, AcceptedStop, accept
from hfp_feed_ingest.application.normalize import normalize, normalize_stop
from hfp_feed_ingest.application.record import record, record_stop, to_avro
from hfp_feed_ingest.domain.record_key import record_key
from hfp_feed_ingest.generated.events import VehiclePosition
from hfp_feed_ingest.tests.hsl_example import (
    VEHICLE_POSITION_SCHEMA,
    example_payload,
    example_stop_payload,
    example_stop_topic,
    example_topic,
    fixed_clock,
)


def position(payload: bytes | None = None) -> VehiclePosition:
    accepted = accept(example_topic(), example_payload() if payload is None else payload)
    assert isinstance(accepted, Accepted)
    return normalize(accepted, fixed_clock)


def test_record_key_joins_operator_id_and_vehicle_number_with_a_slash() -> None:
    assert record_key("0055", "01216") == "0055/01216"


def test_record_key_keeps_the_zero_padding() -> None:
    assert record_key("0012", "00007") == "0012/00007"


def test_two_operators_with_the_same_vehicle_number_have_different_keys() -> None:
    assert record_key("0012", "01216") != record_key("0055", "01216")


def test_to_avro_has_exactly_the_fields_of_the_schema() -> None:
    schema = json.loads(VEHICLE_POSITION_SCHEMA.read_text(encoding="utf-8"))

    assert set(to_avro(position())) == {field["name"] for field in schema["fields"]}


def test_to_avro_keeps_absent_fields_as_none_and_an_on_time_delay_as_zero() -> None:
    record = to_avro(position(example_payload(dl=0, lat=None, long=None)))

    assert record["delay_seconds"] == 0
    assert record["latitude"] is None
    assert record["longitude"] is None
    assert record["stop_id"] is None


def test_record_sends_the_avro_dict_once_under_the_vehicle_key() -> None:
    sent: list[tuple[str, dict[str, object]]] = []
    vehicle_position = position()

    record(vehicle_position, lambda key, avro_record: sent.append((key, avro_record)))

    assert sent == [
        (
            "0055/01216",
            {
                "operator_id": "0055",
                "vehicle_number": "01216",
                "operating_contractor_id": 12,
                "mode": "bus",
                "route_id": "1069",
                "designation": "551",
                "direction": 0,
                "headsign": "Malmi",
                "operating_day": date(2019, 5, 23),
                "start_time": "13:40",
                "stop_id": None,
                "event_time": datetime(2019, 5, 23, 14, 15, 16, tzinfo=UTC),
                "ingest_time": datetime(2026, 11, 25, 12, 0, 0, tzinfo=UTC),
                "latitude": 24.9435,
                "longitude": 60.1967,
                "heading_degrees": 354,
                "speed_ms": 12.5,
                "delay_seconds": -600,
            },
        )
    ]


def test_record_stop_sends_the_avro_dict_once_under_the_vehicle_key() -> None:
    accepted = accept(example_stop_topic("dep"), example_stop_payload("DEP"))
    assert isinstance(accepted, AcceptedStop)
    stop_event = normalize_stop(accepted, fixed_clock)
    sent: list[tuple[str, dict[str, object]]] = []

    record_stop(stop_event, lambda key, avro_record: sent.append((key, avro_record)))

    assert sent == [
        (
            "0055/01216",
            {
                "event_type": "DEP",
                "operator_id": "0055",
                "vehicle_number": "01216",
                "operating_contractor_id": 12,
                "mode": "bus",
                "route_id": "1069",
                "designation": "551",
                "direction": 0,
                "headsign": "Malmi",
                "operating_day": date(2019, 5, 23),
                "start_time": "13:40",
                "stop_id": "1040129",
                "event_time": datetime(2019, 5, 23, 14, 15, 16, tzinfo=UTC),
                "ingest_time": datetime(2026, 11, 25, 12, 0, 0, tzinfo=UTC),
                "scheduled_time": datetime(2026, 12, 7, 18, 1, 30, tzinfo=UTC),
                "delay_seconds": -600,
                "latitude": 24.9435,
                "longitude": 60.1967,
            },
        )
    ]
