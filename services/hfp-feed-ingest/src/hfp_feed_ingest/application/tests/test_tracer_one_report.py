"""One HSL documentation Position report, from MQTT topic and payload to its record key.

Expected values are read off the HSL page (see the fixture).
"""

from hfp_feed_ingest.application.accept import Accepted, accept
from hfp_feed_ingest.application.normalize import normalize
from hfp_feed_ingest.domain.record_key import record_key
from hfp_feed_ingest.tests.hsl_example import example_payload, example_topic, fixed_clock


def accepted(payload: bytes) -> Accepted:
    result = accept(example_topic(), payload)
    assert isinstance(result, Accepted)
    return result


def test_record_key_is_operator_id_and_vehicle_number_from_the_topic() -> None:
    position = normalize(accepted(example_payload()), fixed_clock)

    assert record_key(position.operator_id, position.vehicle_number) == "0055/01216"


def test_record_key_ignores_a_payload_oper_that_differs() -> None:
    for oper in (12, 55, 6, 195):
        position = normalize(accepted(example_payload(oper=oper)), fixed_clock)

        assert record_key(position.operator_id, position.vehicle_number) == "0055/01216"
        assert position.operating_contractor_id == oper
