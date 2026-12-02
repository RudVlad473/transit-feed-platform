"""accept: a message becomes Accepted or a named ParseFailure; only VP is supported in Phase 1."""

import pytest

from hfp_feed_ingest.accept import Accepted, accept
from hfp_feed_ingest.parsing import FailureReason, ParseFailure
from hfp_feed_ingest.parsing.topic import EventType
from hfp_feed_ingest.tests.hsl_example import example_payload, example_topic


def failure_reason(topic: str, payload: bytes) -> FailureReason:
    result = accept(topic, payload)
    assert isinstance(result, ParseFailure)
    return result.reason


def test_accept_returns_the_descriptors_and_the_payload_of_a_vp_message() -> None:
    result = accept(example_topic(), example_payload())

    assert isinstance(result, Accepted)
    assert result.descriptors.event_type is EventType.VP
    assert result.descriptors.operator_id == "0055"
    assert result.payload.desi == "551"


@pytest.mark.parametrize("event", ["arr", "dep"])
def test_arrival_and_departure_are_unsupported_until_phase_two(event: str) -> None:
    topic = example_topic().replace("/vp/", f"/{event}/")

    assert failure_reason(topic, example_payload()) is FailureReason.UNSUPPORTED_EVENT_TYPE


@pytest.mark.parametrize("event", ["doo", "doc", "due", "tlr"])
def test_an_event_type_outside_vp_arr_dep_is_unsupported(event: str) -> None:
    topic = example_topic().replace("/vp/", f"/{event}/")

    assert failure_reason(topic, example_payload()) is FailureReason.UNSUPPORTED_EVENT_TYPE


def test_unsupported_event_type_is_decided_before_the_payload_is_read() -> None:
    topic = example_topic().replace("/vp/", "/doo/")

    assert failure_reason(topic, b"") is FailureReason.UNSUPPORTED_EVENT_TYPE


def test_a_bad_topic_is_reported_before_a_bad_payload() -> None:
    assert failure_reason("/not/an/hfp/topic", b"") is FailureReason.INVALID_TOPIC


def test_an_empty_payload_on_a_good_topic_is_a_json_decode_error() -> None:
    assert failure_reason(example_topic(), b"") is FailureReason.JSON_DECODE_ERROR


def test_a_vp_topic_with_an_arr_wrapper_is_a_missing_wrapper() -> None:
    payload = b'{"ARR":{"tst":"2019-05-23T14:15:16.000Z"}}'

    assert failure_reason(example_topic(), payload) is FailureReason.MISSING_WRAPPER


def test_an_oversize_payload_is_too_large() -> None:
    payload = example_payload() + b" " * 8192

    assert failure_reason(example_topic(), payload) is FailureReason.PAYLOAD_TOO_LARGE


def test_an_invalid_field_is_an_invalid_payload() -> None:
    assert failure_reason(example_topic(), example_payload(dir="3")) is (
        FailureReason.INVALID_PAYLOAD
    )
