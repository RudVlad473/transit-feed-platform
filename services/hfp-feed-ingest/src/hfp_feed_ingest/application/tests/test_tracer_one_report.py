"""One HSL documentation Position report, from MQTT topic and payload to keyed Avro bytes.

Everything runs for real except the broker hop, which test_service_integration.py checks. Expected
values are read off the HSL page (see the fixture).
"""

import io
import json
from datetime import UTC, date, datetime

import fastavro

from hfp_feed_ingest.application.accept import Accepted, accept
from hfp_feed_ingest.application.normalize import normalize
from hfp_feed_ingest.application.record import to_avro
from hfp_feed_ingest.domain.record_key import record_key
from hfp_feed_ingest.tests.hsl_example import (
    FIXED_NOW,
    VEHICLE_POSITION_SCHEMA,
    example_payload,
    example_topic,
    fixed_clock,
)

SCHEMA = fastavro.parse_schema(json.loads(VEHICLE_POSITION_SCHEMA.read_text(encoding="utf-8")))


def accepted(payload: bytes) -> Accepted:
    result = accept(example_topic(), payload)
    assert isinstance(result, Accepted)
    return result


def avro_round_trip(payload: bytes) -> dict[str, object]:
    record = to_avro(normalize(accepted(payload), fixed_clock))
    buffer = io.BytesIO()
    fastavro.schemaless_writer(buffer, SCHEMA, record)
    buffer.seek(0)
    decoded = fastavro.schemaless_reader(buffer, SCHEMA)
    assert isinstance(decoded, dict)
    return decoded


def test_documented_report_round_trips_through_avro_with_documented_values() -> None:
    decoded = avro_round_trip(example_payload())

    assert decoded == {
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
        "ingest_time": FIXED_NOW,
        "latitude": 24.9435,
        "longitude": 60.1967,
        "heading_degrees": 354,
        "speed_ms": 12.5,
        "delay_seconds": -600,
    }


def test_record_key_is_operator_id_and_vehicle_number_from_the_topic() -> None:
    position = normalize(accepted(example_payload()), fixed_clock)

    assert record_key(position.operator_id, position.vehicle_number) == "0055/01216"


def test_record_key_ignores_a_payload_oper_that_differs() -> None:
    for oper in (12, 55, 6, 195):
        position = normalize(accepted(example_payload(oper=oper)), fixed_clock)

        assert record_key(position.operator_id, position.vehicle_number) == "0055/01216"
        assert position.operating_contractor_id == oper


def test_delay_in_the_record_is_the_negation_of_the_wire_dl() -> None:
    assert avro_round_trip(example_payload(dl=600))["delay_seconds"] == -600
    assert avro_round_trip(example_payload(dl=-57))["delay_seconds"] == 57
