"""parse_feed_payload: the whole shape of the HFP payload, and a named failure for each way out.

Valid examples are the HSL documentation's payload (fixture). The size cap is the one of T-01-18:
8192 bytes parse and 8193 do not.
"""

from datetime import UTC, date, datetime

import pytest

from hfp_feed_ingest.models import FailureReason, ParseFailure
from hfp_feed_ingest.parsing.feed_payload import FeedPayload, parse_feed_payload
from hfp_feed_ingest.settings import MAX_PAYLOAD_BYTES
from hfp_feed_ingest.tests.hsl_example import example_payload, example_payload_without


def parsed(raw: bytes) -> FeedPayload:
    result = parse_feed_payload(raw)
    assert isinstance(result, FeedPayload)
    return result


def failure_reason(raw: bytes) -> FailureReason:
    result = parse_feed_payload(raw)
    assert isinstance(result, ParseFailure)
    return result.reason


def padded_to(raw: bytes, size: int) -> bytes:
    """Trailing whitespace is valid JSON, so the payload stays valid at any size."""
    return raw + b" " * (size - len(raw))


def test_parse_feed_payload_reads_the_documented_example() -> None:
    payload = parsed(example_payload())

    assert payload.desi == "551"
    assert payload.raw_direction == "1"
    assert payload.operating_contractor_id == 12
    assert payload.tst == datetime(2019, 5, 23, 14, 15, 16, tzinfo=UTC)
    assert payload.tsi == 1416308975
    assert payload.spd == 12.5
    assert payload.hdg == 354
    assert payload.lat == 24.9435
    assert payload.long == 60.1967
    assert payload.raw_delay_seconds == 600
    assert payload.oday == date(2019, 5, 23)
    assert payload.start == "13:40"
    assert payload.stop is None


@pytest.mark.parametrize("raw", [b"", b" ", b"\n"])
def test_empty_payload_is_a_json_decode_error(raw: bytes) -> None:
    assert failure_reason(raw) is FailureReason.JSON_DECODE_ERROR


def test_payload_cut_in_half_is_a_json_decode_error() -> None:
    whole = example_payload()

    assert failure_reason(whole[: len(whole) // 2]) is FailureReason.JSON_DECODE_ERROR


def test_payload_that_is_not_utf8_is_a_json_decode_error() -> None:
    assert failure_reason(b'{"VP":{"desi":"\xff\xfe"}}') is FailureReason.JSON_DECODE_ERROR


@pytest.mark.parametrize("raw", [b'{"ARR":{"tst":"2019-05-23T14:15:16.000Z"}}', b"{}"])
def test_payload_without_the_vp_wrapper_is_a_missing_wrapper(raw: bytes) -> None:
    assert failure_reason(raw) is FailureReason.MISSING_WRAPPER


def test_wrapper_key_is_case_sensitive() -> None:
    assert failure_reason(b'{"vp":{"tst":"2019-05-23T14:15:16.000Z"}}') is (
        FailureReason.MISSING_WRAPPER
    )


@pytest.mark.parametrize("raw", [b"[]", b"null", b"7", b'"VP"'])
def test_payload_that_is_not_an_object_is_invalid(raw: bytes) -> None:
    assert failure_reason(raw) is FailureReason.INVALID_PAYLOAD


def test_wrapper_that_is_not_an_object_is_invalid() -> None:
    assert failure_reason(b'{"VP":"551"}') is FailureReason.INVALID_PAYLOAD


@pytest.mark.parametrize("direction", ["3", "0", "", 1, 2])
def test_dir_outside_the_literals_one_and_two_is_invalid(direction: object) -> None:
    assert failure_reason(example_payload(dir=direction)) is FailureReason.INVALID_PAYLOAD


@pytest.mark.parametrize("delay", ["57", "late", 1.5, True])
def test_dl_that_is_not_an_integer_is_invalid(delay: object) -> None:
    assert failure_reason(example_payload(dl=delay)) is FailureReason.INVALID_PAYLOAD


@pytest.mark.parametrize(
    "tst",
    ["yesterday", "", "2019-05-23", "2019-05-23T14:15:16", 1416308975, None],
)
def test_tst_that_is_not_an_aware_iso_8601_instant_is_invalid(tst: object) -> None:
    assert failure_reason(example_payload(tst=tst)) is FailureReason.INVALID_PAYLOAD


def test_missing_tst_is_invalid() -> None:
    assert failure_reason(example_payload_without("tst")) is FailureReason.INVALID_PAYLOAD


@pytest.mark.parametrize("field", ["lat", "long", "spd"])
def test_a_string_where_a_number_belongs_is_invalid(field: str) -> None:
    assert failure_reason(example_payload(**{field: "60.1"})) is FailureReason.INVALID_PAYLOAD


def test_oper_that_is_not_an_integer_is_invalid() -> None:
    assert failure_reason(example_payload(oper="0012")) is FailureReason.INVALID_PAYLOAD


def test_oday_that_is_not_a_date_is_invalid() -> None:
    assert failure_reason(example_payload(oday="23.5.2019")) is FailureReason.INVALID_PAYLOAD


def test_payload_of_exactly_the_cap_parses() -> None:
    raw = padded_to(example_payload(), MAX_PAYLOAD_BYTES)

    assert len(raw) == 8192
    assert parsed(raw).desi == "551"


def test_payload_one_byte_over_the_cap_is_too_large() -> None:
    raw = padded_to(example_payload(), MAX_PAYLOAD_BYTES + 1)

    assert len(raw) == 8193
    assert failure_reason(raw) is FailureReason.PAYLOAD_TOO_LARGE


def test_oversize_payload_is_too_large_even_when_it_is_not_json() -> None:
    assert failure_reason(b"x" * 8193) is FailureReason.PAYLOAD_TOO_LARGE


def test_null_latitude_and_longitude_are_carried_as_absence() -> None:
    payload = parsed(example_payload(lat=None, long=None))

    assert payload.lat is None
    assert payload.long is None


def test_missing_latitude_and_longitude_are_carried_as_absence() -> None:
    payload = parsed(example_payload_without("lat", "long"))

    assert payload.lat is None
    assert payload.long is None


def test_null_delay_is_carried_as_absence_and_zero_is_not() -> None:
    assert parsed(example_payload(dl=None)).raw_delay_seconds is None
    assert parsed(example_payload(dl=0)).raw_delay_seconds == 0


def test_an_integer_latitude_is_a_float_number() -> None:
    assert parsed(example_payload(lat=60)).lat == 60.0


def test_fields_the_platform_does_not_carry_are_ignored() -> None:
    assert parsed(example_payload(brand_new_hsl_field="x")).desi == "551"


def test_stop_is_accepted_as_text_or_as_an_integer() -> None:
    """The HSL page types `stop` as a String, but the live feed sends an integer for most
    messages (live check 2026-11-25: 7908 of 19312), so both shapes are the contract."""
    assert parsed(example_payload(stop="1130435")).stop == "1130435"
    assert parsed(example_payload(stop=1130435)).stop == 1130435


@pytest.mark.parametrize("stop", [1130435.5, True, [], {}])
def test_stop_that_is_neither_text_nor_an_integer_is_invalid(stop: object) -> None:
    assert failure_reason(example_payload(stop=stop)) is FailureReason.INVALID_PAYLOAD


def test_offset_tst_is_parsed_as_the_same_instant() -> None:
    payload = parsed(example_payload(tst="2019-05-23T17:15:16.000+03:00"))

    assert payload.tst == datetime(2019, 5, 23, 14, 15, 16, tzinfo=UTC)
