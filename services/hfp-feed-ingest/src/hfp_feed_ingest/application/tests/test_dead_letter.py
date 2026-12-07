"""dead_letter: what `hfp.dlq.v1` holds of a Rejected message."""

from datetime import UTC, datetime, timedelta, timezone

from hfp_feed_ingest.application.accept import Rejected
from hfp_feed_ingest.application.dead_letter import DeadLetter, dead_letter
from hfp_feed_ingest.domain.parse_failure import FailureReason

TOPIC = "/hfp/v2/journey/ongoing/vp/bus/0055/01216/1069/1/Malmi/07:20/1130106"
INGEST_TIME = datetime(2026, 12, 7, 18, 0, 0, 123000, tzinfo=UTC)


def dead_letter_of(payload: bytes, ingest_time: datetime = INGEST_TIME) -> DeadLetter:
    rejected = Rejected(FailureReason.JSON_DECODE_ERROR, "0055/01216")
    return dead_letter(rejected, TOPIC, payload, ingest_time)


def test_dead_letter_holds_the_raw_payload_the_key_and_the_four_headers() -> None:
    result = dead_letter_of(b"not json")

    assert result == DeadLetter(
        key="0055/01216",
        value=b"not json",
        headers=(
            ("reason", b"json_decode_error"),
            (
                "mqtt_topic",
                b"/hfp/v2/journey/ongoing/vp/bus/0055/01216/1069/1/Malmi/07:20/1130106",
            ),
            ("ingest_time", b"2026-12-07T18:00:00.123Z"),
            ("payload_bytes", b"8"),
        ),
    )


def test_dead_letter_has_no_key_when_the_rejection_has_none() -> None:
    rejected = Rejected(FailureReason.INVALID_TOPIC, None)

    result = dead_letter(rejected, "/not/hfp", b"{}", INGEST_TIME)

    assert result.key is None


def test_dead_letter_cuts_a_long_payload_at_the_limit_and_keeps_its_length() -> None:
    result = dead_letter_of(b"x" * 9000)

    assert result.value == b"x" * 8192
    assert dict(result.headers)["payload_bytes"] == b"9000"


def test_dead_letter_of_an_empty_payload_has_an_empty_value_and_length_zero() -> None:
    result = dead_letter_of(b"")

    assert result.value == b""
    assert dict(result.headers)["payload_bytes"] == b"0"


def test_dead_letter_writes_the_ingest_time_in_utc_whatever_the_clock_s_offset() -> None:
    helsinki_winter = timezone(timedelta(hours=2))

    result = dead_letter_of(b"", datetime(2026, 12, 7, 20, 0, 0, 123000, tzinfo=helsinki_winter))

    assert dict(result.headers)["ingest_time"] == b"2026-12-07T18:00:00.123Z"
