import pytest

from hfp_feed_ingest.application.accept import (
    Accepted,
    AcceptedStop,
    Ignored,
    Rejected,
    accept,
)
from hfp_feed_ingest.domain.event_type import EventType, IgnoredEventType
from hfp_feed_ingest.domain.parse_failure import FailureReason
from hfp_feed_ingest.tests.hsl_example import (
    example_payload,
    example_payload_without,
    example_stop_payload,
    example_stop_topic,
    example_topic,
)


def padded_to(payload: bytes, size: int) -> bytes:
    """Trailing spaces leave the JSON valid, so only the size changes."""
    return payload + b" " * (size - len(payload))


def test_accept_returns_the_descriptors_and_the_payload_of_a_vp_message() -> None:
    result = accept(example_topic(), example_payload())

    assert isinstance(result, Accepted)
    assert result.descriptors.event_type is EventType.VP
    assert result.descriptors.operator_id == "0055"
    assert result.payload.desi == "551"


@pytest.mark.parametrize(
    ("level", "wrapper", "event_type"),
    [("arr", "ARR", EventType.ARR), ("ars", "ARS", EventType.ARS), ("dep", "DEP", EventType.DEP)],
)
def test_accept_returns_a_stop_report_read_under_its_own_wrapper(
    level: str, wrapper: str, event_type: EventType
) -> None:
    result = accept(example_stop_topic(level), example_stop_payload(wrapper))

    assert isinstance(result, AcceptedStop)
    assert result.descriptors.event_type is event_type
    assert result.payload.stop == 1040129


def test_accept_rejects_a_stop_report_under_the_vp_wrapper() -> None:
    assert accept(example_stop_topic("arr"), example_stop_payload("VP")) == Rejected(
        FailureReason.MISSING_WRAPPER, "0055/01216"
    )


@pytest.mark.parametrize(
    "payload",
    [
        example_stop_payload("DEP", stop=None),
        example_stop_payload("DEP", without=("stop",)),
        example_stop_payload("DEP", stop=""),
    ],
    ids=["null", "missing", "empty"],
)
def test_accept_rejects_a_stop_report_that_names_no_stop(payload: bytes) -> None:
    assert accept(example_stop_topic("dep"), payload) == Rejected(
        FailureReason.INVALID_PAYLOAD, "0055/01216"
    )


def test_accept_rejects_a_stop_report_with_a_delay_beyond_the_bound() -> None:
    payload = example_stop_payload("ARS", dl=7201)

    assert accept(example_stop_topic("ars"), payload) == Rejected(
        FailureReason.DELAY_OUT_OF_BOUNDS, "0055/01216"
    )


def test_accept_ignores_an_unwanted_event_type_before_reading_the_payload() -> None:
    topic = example_topic().replace("/vp/", "/due/")

    assert accept(topic, b"") == Ignored(IgnoredEventType.DUE)


def test_accept_rejects_a_malformed_topic_without_a_key_before_reading_the_payload() -> None:
    assert accept("/not/an/hfp/topic", b"") == Rejected(FailureReason.INVALID_TOPIC, None)


def test_accept_rejects_an_empty_payload_as_a_json_decode_error_under_the_vehicle_key() -> None:
    assert accept(example_topic(), b"") == Rejected(FailureReason.JSON_DECODE_ERROR, "0055/01216")


@pytest.mark.parametrize("payload", [b"{}", b'{"ARR":{"tst":"2019-05-23T14:15:16.000Z"}}'])
def test_accept_rejects_an_object_without_the_vp_wrapper(payload: bytes) -> None:
    assert accept(example_topic(), payload) == Rejected(FailureReason.MISSING_WRAPPER, "0055/01216")


def test_accept_takes_a_payload_of_exactly_the_size_limit() -> None:
    payload = padded_to(example_payload(), 8192)

    assert isinstance(accept(example_topic(), payload), Accepted)


def test_accept_rejects_a_payload_one_byte_over_the_size_limit() -> None:
    payload = padded_to(example_payload(), 8193)

    assert accept(example_topic(), payload) == Rejected(
        FailureReason.PAYLOAD_TOO_LARGE, "0055/01216"
    )


def test_accept_rejects_an_invalid_field_as_an_invalid_payload() -> None:
    assert accept(example_topic(), example_payload(dir="3")) == Rejected(
        FailureReason.INVALID_PAYLOAD, "0055/01216"
    )


@pytest.mark.parametrize("wire_delay", [7200, -7200])
def test_accept_takes_a_delay_at_the_bound(wire_delay: int) -> None:
    assert isinstance(accept(example_topic(), example_payload(dl=wire_delay)), Accepted)


def test_accept_takes_a_report_without_a_delay() -> None:
    assert isinstance(accept(example_topic(), example_payload_without("dl")), Accepted)


@pytest.mark.parametrize("wire_delay", [7201, -7201])
def test_accept_rejects_a_delay_one_second_beyond_the_bound(wire_delay: int) -> None:
    assert accept(example_topic(), example_payload(dl=wire_delay)) == Rejected(
        FailureReason.DELAY_OUT_OF_BOUNDS, "0055/01216"
    )


def test_accept_takes_a_report_without_coordinates() -> None:
    payload = example_payload_without("lat", "long")

    assert isinstance(accept(example_topic(), payload), Accepted)
