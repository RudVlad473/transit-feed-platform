"""ingest_message: one feed message through accept, normalize and record."""

import json

import pytest

from hfp_feed_ingest.application.ingest_message import ingest_message
from hfp_feed_ingest.tests.hsl_example import example_payload, example_topic, fixed_clock


def test_ingest_message_sends_the_normalized_record_under_the_vehicle_key() -> None:
    sent: list[tuple[str, dict[str, object]]] = []

    ingest_message(
        example_topic(),
        example_payload(),
        clock=fixed_clock,
        send=lambda key, avro_record: sent.append((key, avro_record)),
    )

    [(key, avro_record)] = sent
    assert key == "0055/01216"
    assert avro_record["delay_seconds"] == -600


def test_ingest_message_logs_a_parse_failure_and_sends_nothing_for_an_empty_payload(
    capsys: pytest.CaptureFixture[str],
) -> None:
    sent: list[tuple[str, dict[str, object]]] = []

    ingest_message(
        example_topic(),
        b"",
        clock=fixed_clock,
        send=lambda key, avro_record: sent.append((key, avro_record)),
    )

    assert sent == []
    [line] = capsys.readouterr().out.splitlines()
    assert json.loads(line) == {
        "event": "parse_failure",
        "reason": "json_decode_error",
        "topic": (
            "/hfp/v2/journey/ongoing/vp/bus/0055/01216/1069/1/Malmi/07:20/1130106/2/60;24/19/73/44"
        ),
    }
