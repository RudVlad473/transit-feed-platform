"""ingest_message: one feed message through accept, then to the port its outcome names."""

import json
from datetime import UTC, datetime

import pytest

from hfp_feed_ingest.application.dead_letter import DeadLetter
from hfp_feed_ingest.application.ingest_message import ingest_message
from hfp_feed_ingest.domain.parse_failure import FailureReason
from hfp_feed_ingest.generated.events import StopEvent, VehiclePosition
from hfp_feed_ingest.tests.hsl_example import (
    example_payload,
    example_stop_payload,
    example_topic,
    fixed_clock,
)

EXAMPLE_TOPIC = (
    "/hfp/v2/journey/ongoing/vp/bus/0055/01216/1069/1/Malmi/07:20/1130106/2/60;24/19/73/44"
)


class OutboundRecorder:
    """What the use case handed to each of its outbound ports."""

    def __init__(self) -> None:
        self.sent: list[tuple[str, VehiclePosition]] = []
        self.sent_stop_events: list[tuple[str, StopEvent]] = []
        self.rejected: list[DeadLetter] = []
        self.counted_rejections: list[FailureReason] = []
        self.ignored: list[str] = []
        self.rejection_steps: list[str] = []
        """Which of the two ports of a Rejected message was called, in call order."""

    def reject(self, letter: DeadLetter) -> None:
        self.rejected.append(letter)
        self.rejection_steps.append("reject")

    def count_rejected(self, reason: FailureReason) -> None:
        self.counted_rejections.append(reason)
        self.rejection_steps.append("count_rejected")


def ingest(topic: str, payload: bytes, *, topic_is_utf8: bool = True) -> OutboundRecorder:
    outbound = OutboundRecorder()
    ingest_message(
        topic,
        payload,
        topic_is_utf8=topic_is_utf8,
        clock=fixed_clock,
        send=lambda key, position: outbound.sent.append((key, position)),
        send_stop_event=lambda key, event: outbound.sent_stop_events.append((key, event)),
        reject=outbound.reject,
        count_rejected=outbound.count_rejected,
        ignore=outbound.ignored.append,
    )
    return outbound


def test_ingest_message_sends_the_normalized_record_under_the_vehicle_key() -> None:
    outbound = ingest(example_topic(), example_payload())

    [(key, position)] = outbound.sent
    assert key == "0055/01216"
    assert position.delay_seconds == -600
    assert outbound.rejected == []
    assert outbound.counted_rejections == []
    assert outbound.ignored == []


def test_ingest_message_sends_an_arrival_report_to_the_stop_event_port_only() -> None:
    outbound = ingest(EXAMPLE_TOPIC.replace("/vp/", "/ars/"), example_stop_payload("ARS"))

    [(key, stop_event)] = outbound.sent_stop_events
    assert key == "0055/01216"
    assert stop_event.stop_id == "1040129"
    assert outbound.sent == []
    assert outbound.rejected == []
    assert outbound.ignored == []


def test_ingest_message_hands_a_rejected_message_to_the_reject_port_and_logs_it(
    capsys: pytest.CaptureFixture[str],
) -> None:
    outbound = ingest(example_topic(), b"")

    assert outbound.rejected == [
        DeadLetter(
            key="0055/01216",
            payload=b"",
            payload_bytes=0,
            reason=FailureReason.JSON_DECODE_ERROR,
            mqtt_topic=EXAMPLE_TOPIC,
            ingest_time=datetime(2026, 11, 25, 12, 0, tzinfo=UTC),
        )
    ]
    assert outbound.sent == []
    assert outbound.ignored == []
    [line] = capsys.readouterr().out.splitlines()
    assert json.loads(line) == {
        "event": "parse_failure",
        "reason": "json_decode_error",
        "topic": EXAMPLE_TOPIC,
    }


def test_ingest_message_counts_a_rejected_message_after_handing_it_to_the_reject_port() -> None:
    outbound = ingest(example_topic(), b"")

    assert outbound.counted_rejections == [FailureReason.JSON_DECODE_ERROR]
    assert outbound.rejection_steps == ["reject", "count_rejected"]


def test_ingest_message_hands_an_ignored_event_type_to_the_ignore_port_and_logs_it(
    capsys: pytest.CaptureFixture[str],
) -> None:
    topic = EXAMPLE_TOPIC.replace("/vp/", "/due/")

    outbound = ingest(topic, example_payload())

    assert outbound.ignored == ["DUE"]
    assert outbound.sent == []
    assert outbound.rejected == []
    [line] = capsys.readouterr().out.splitlines()
    assert json.loads(line) == {"event": "ignored", "event_type": "DUE", "topic": topic}


def test_ingest_message_rejects_a_topic_that_was_not_utf8_even_when_its_text_would_parse() -> None:
    escaped_headsign = EXAMPLE_TOPIC.replace("/Malmi/", "/Mal\\xffmi/")

    outbound = ingest(escaped_headsign, example_payload(), topic_is_utf8=False)

    assert outbound.sent == []
    [letter] = outbound.rejected
    assert letter.key is None
    assert letter.reason == FailureReason.INVALID_TOPIC
    assert letter.mqtt_topic == escaped_headsign
