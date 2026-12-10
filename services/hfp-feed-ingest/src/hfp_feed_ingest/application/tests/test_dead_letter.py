"""dead_letter: what the platform keeps of a Rejected message."""

from datetime import UTC, datetime

import pytest

from hfp_feed_ingest.application.accept import Rejected
from hfp_feed_ingest.application.dead_letter import DeadLetter, dead_letter
from hfp_feed_ingest.domain.parse_failure import FailureReason

TOPIC = "/hfp/v2/journey/ongoing/vp/bus/0055/01216/1069/1/Malmi/07:20/1130106"
INGEST_TIME = datetime(2026, 12, 7, 18, 0, 0, 123000, tzinfo=UTC)


def dead_letter_of(payload: bytes) -> DeadLetter:
    rejected = Rejected(FailureReason.JSON_DECODE_ERROR, "0055/01216")
    return dead_letter(rejected, TOPIC, payload, INGEST_TIME)


def test_dead_letter_holds_the_raw_payload_the_key_and_why_it_was_rejected() -> None:
    result = dead_letter_of(b"not json")

    assert result == DeadLetter(
        key="0055/01216",
        payload=b"not json",
        payload_bytes=8,
        reason=FailureReason.JSON_DECODE_ERROR,
        mqtt_topic="/hfp/v2/journey/ongoing/vp/bus/0055/01216/1069/1/Malmi/07:20/1130106",
        ingest_time=datetime(2026, 12, 7, 18, 0, 0, 123000, tzinfo=UTC),
    )


def test_dead_letter_has_no_key_when_the_rejection_has_none() -> None:
    rejected = Rejected(FailureReason.INVALID_TOPIC, None)

    result = dead_letter(rejected, "/not/hfp", b"{}", INGEST_TIME)

    assert result.key is None


def test_dead_letter_cuts_a_long_payload_at_the_limit_and_keeps_its_length() -> None:
    result = dead_letter_of(b"x" * 9000)

    assert result.payload == b"x" * 8192
    assert result.payload_bytes == 9000


@pytest.mark.parametrize(("size", "kept"), [(8192, 8192), (8193, 8192)])
def test_dead_letter_keeps_at_most_8192_bytes_of_the_payload(size: int, kept: int) -> None:
    result = dead_letter_of(b"x" * size)

    assert result.payload == b"x" * kept
    assert result.payload_bytes == size


def test_dead_letter_of_an_empty_payload_has_an_empty_value_and_length_zero() -> None:
    result = dead_letter_of(b"")

    assert result.payload == b""
    assert result.payload_bytes == 0
