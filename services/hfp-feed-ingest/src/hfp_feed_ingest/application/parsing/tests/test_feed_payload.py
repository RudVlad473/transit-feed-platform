"""parse_feed_payload: the whole shape of the HFP payload, and a named failure for each way out.

Valid examples are the HSL documentation's payload (fixture).
"""

from datetime import UTC, date, datetime

import pytest

from hfp_feed_ingest.application.parsing.feed_payload import (
    FeedPayload,
    StopPayload,
    parse_feed_payload,
)
from hfp_feed_ingest.domain.event_type import EventType
from hfp_feed_ingest.domain.parse_failure import FailureReason, ParseFailure
from hfp_feed_ingest.domain.raw_direction import RawDirection
from hfp_feed_ingest.settings import MAX_PAYLOAD_BYTES
from hfp_feed_ingest.tests.hsl_example import (
    example_payload,
    example_payload_without,
    example_stop_payload,
)


def parsed(raw: bytes) -> FeedPayload:
    result = parse_feed_payload(raw, EventType.POSITION_REPORT)
    assert isinstance(result, FeedPayload)
    return result


def failure_reason(raw: bytes) -> FailureReason:
    result = parse_feed_payload(raw, EventType.POSITION_REPORT)
    assert isinstance(result, ParseFailure)
    return result.reason


def parsed_stop(raw: bytes) -> StopPayload:
    result = parse_feed_payload(raw, EventType.ARRIVAL)
    assert isinstance(result, StopPayload)
    return result


def padded_to(raw: bytes, size: int) -> bytes:
    """Trailing whitespace is valid JSON, so the payload stays valid at any size."""
    return raw + b" " * (size - len(raw))


def test_parse_feed_payload_reads_the_documented_example() -> None:
    payload = parsed(example_payload())

    assert payload.designation == "551"
    assert payload.raw_direction is RawDirection.ONE
    assert payload.operating_contractor_id == 12
    assert payload.event_time == datetime(2019, 5, 23, 14, 15, 16, tzinfo=UTC)
    assert payload.event_time_unix_seconds == 1416308975
    assert payload.speed_ms == 12.5
    assert payload.heading_degrees == 354
    assert payload.latitude == 24.9435
    assert payload.longitude == 60.1967
    assert payload.raw_delay_seconds == 600
    assert payload.operating_day == date(2019, 5, 23)
    assert payload.start_time == "13:40"
    assert payload.stop_id is None


@pytest.mark.parametrize("raw", [b"", b" ", b"\n"])
def test_empty_payload_is_a_json_decode_error(raw: bytes) -> None:
    reason = failure_reason(raw)

    assert reason is FailureReason.JSON_DECODE_ERROR


def test_payload_cut_in_half_is_a_json_decode_error() -> None:
    whole = example_payload()

    assert failure_reason(whole[: len(whole) // 2]) is FailureReason.JSON_DECODE_ERROR


def test_payload_that_is_not_utf8_is_a_json_decode_error() -> None:
    raw = b'{"VP":{"desi":"\xff\xfe"}}'

    reason = failure_reason(raw)

    assert reason is FailureReason.JSON_DECODE_ERROR


@pytest.mark.parametrize("raw", [b'{"ARR":{"tst":"2019-05-23T14:15:16.000Z"}}', b"{}"])
def test_payload_without_the_position_report_wrapper_is_a_missing_wrapper(raw: bytes) -> None:
    reason = failure_reason(raw)

    assert reason is FailureReason.MISSING_WRAPPER


def test_wrapper_key_is_case_sensitive() -> None:
    raw = b'{"vp":{"tst":"2019-05-23T14:15:16.000Z"}}'

    reason = failure_reason(raw)

    assert reason is FailureReason.MISSING_WRAPPER


@pytest.mark.parametrize("raw", [b"[]", b"null", b"7", b'"VP"'])
def test_payload_that_is_not_an_object_is_invalid(raw: bytes) -> None:
    reason = failure_reason(raw)

    assert reason is FailureReason.INVALID_PAYLOAD


def test_wrapper_that_is_not_an_object_is_invalid() -> None:
    raw = b'{"VP":"551"}'

    reason = failure_reason(raw)

    assert reason is FailureReason.INVALID_PAYLOAD


@pytest.mark.parametrize("direction", ["3", "0", "", 1, 2])
def test_a_raw_direction_outside_the_literals_one_and_two_is_invalid(direction: object) -> None:
    raw = example_payload(dir=direction)

    reason = failure_reason(raw)

    assert reason is FailureReason.INVALID_PAYLOAD


@pytest.mark.parametrize("delay", ["57", "late", 1.5, True])
def test_a_raw_delay_that_is_not_an_integer_is_invalid(delay: object) -> None:
    raw = example_payload(dl=delay)

    reason = failure_reason(raw)

    assert reason is FailureReason.INVALID_PAYLOAD


@pytest.mark.parametrize(
    "event_time",
    ["yesterday", "", "2019-05-23", "2019-05-23T14:15:16", 1416308975, None],
)
def test_an_event_time_that_is_not_an_aware_iso_8601_instant_is_invalid(
    event_time: object,
) -> None:
    raw = example_payload(tst=event_time)

    reason = failure_reason(raw)

    assert reason is FailureReason.INVALID_PAYLOAD


def test_a_payload_without_an_event_time_is_invalid() -> None:
    raw = example_payload_without("tst")

    reason = failure_reason(raw)

    assert reason is FailureReason.INVALID_PAYLOAD


@pytest.mark.parametrize("field", ["lat", "long", "spd"])
def test_a_string_where_a_number_belongs_is_invalid(field: str) -> None:
    raw = example_payload(**{field: "60.1"})

    reason = failure_reason(raw)

    assert reason is FailureReason.INVALID_PAYLOAD


@pytest.mark.parametrize("number", [b"NaN", b"Infinity", b"-Infinity", b"1e999", b"9" * 400])
@pytest.mark.parametrize("field", [b"lat", b"long", b"spd"])
def test_a_number_that_is_not_finite_is_invalid(field: bytes, number: bytes) -> None:
    raw = b'{"VP":{"tst":"2019-05-23T14:15:16.000Z","%s":%s}}' % (field, number)

    assert failure_reason(raw) is FailureReason.INVALID_PAYLOAD


def test_an_operating_contractor_id_that_is_not_an_integer_is_invalid() -> None:
    raw = example_payload(oper="0012")

    reason = failure_reason(raw)

    assert reason is FailureReason.INVALID_PAYLOAD


def test_an_operating_day_that_is_not_a_date_is_invalid() -> None:
    raw = example_payload(oday="23.5.2019")

    reason = failure_reason(raw)

    assert reason is FailureReason.INVALID_PAYLOAD


def test_payload_of_exactly_the_cap_parses() -> None:
    raw = padded_to(example_payload(), MAX_PAYLOAD_BYTES)

    assert len(raw) == 8192
    assert parsed(raw).designation == "551"


def test_payload_one_byte_over_the_cap_is_too_large() -> None:
    raw = padded_to(example_payload(), MAX_PAYLOAD_BYTES + 1)

    assert len(raw) == 8193
    assert failure_reason(raw) is FailureReason.PAYLOAD_TOO_LARGE


def test_oversize_payload_is_too_large_even_when_it_is_not_json() -> None:
    raw = b"x" * 8193

    reason = failure_reason(raw)

    assert reason is FailureReason.PAYLOAD_TOO_LARGE


def test_null_latitude_and_longitude_are_carried_as_absence() -> None:
    payload = parsed(example_payload(lat=None, long=None))

    assert payload.latitude is None
    assert payload.longitude is None


def test_missing_latitude_and_longitude_are_carried_as_absence() -> None:
    payload = parsed(example_payload_without("lat", "long"))

    assert payload.latitude is None
    assert payload.longitude is None


def test_a_null_delay_is_carried_as_absence() -> None:
    raw = example_payload(dl=None)

    payload = parsed(raw)

    assert payload.raw_delay_seconds is None


def test_a_delay_of_zero_is_carried_as_zero_not_as_absence() -> None:
    raw = example_payload(dl=0)

    payload = parsed(raw)

    assert payload.raw_delay_seconds == 0


def test_an_integer_latitude_is_a_float_number() -> None:
    raw = example_payload(lat=60)

    payload = parsed(raw)

    assert payload.latitude == 60.0


def test_fields_the_platform_does_not_carry_are_ignored() -> None:
    raw = example_payload(brand_new_hsl_field="x")

    payload = parsed(raw)

    assert payload.designation == "551"


def test_a_stop_given_as_text_is_accepted_as_text() -> None:
    """Both shapes are the contract (domain ADR 0003)."""
    raw = example_payload(stop="1130435")

    payload = parsed(raw)

    assert payload.stop_id == "1130435"


def test_a_stop_given_as_an_integer_is_accepted_as_an_integer() -> None:
    """Both shapes are the contract (domain ADR 0003)."""
    raw = example_payload(stop=1130435)

    payload = parsed(raw)

    assert payload.stop_id == 1130435


@pytest.mark.parametrize("stop", [1130435.5, True, [], {}])
def test_stop_that_is_neither_text_nor_an_integer_is_invalid(stop: object) -> None:
    raw = example_payload(stop=stop)

    reason = failure_reason(raw)

    assert reason is FailureReason.INVALID_PAYLOAD


def test_an_event_time_with_an_offset_is_parsed_as_the_same_instant() -> None:
    payload = parsed(example_payload(tst="2019-05-23T17:15:16.000+03:00"))

    assert payload.event_time == datetime(2019, 5, 23, 14, 15, 16, tzinfo=UTC)


@pytest.mark.parametrize("operating_contractor_id", [2147483647, -2147483648])
def test_an_operating_contractor_id_at_an_int32_bound_is_accepted(
    operating_contractor_id: int,
) -> None:
    raw = example_payload(oper=operating_contractor_id)

    payload = parsed(raw)

    assert payload.operating_contractor_id == operating_contractor_id


@pytest.mark.parametrize("heading_degrees", [2147483647, -2147483648])
def test_a_heading_at_an_int32_bound_is_accepted(heading_degrees: int) -> None:
    raw = example_payload(hdg=heading_degrees)

    payload = parsed(raw)

    assert payload.heading_degrees == heading_degrees


@pytest.mark.parametrize("value", [2147483648, -2147483649])
@pytest.mark.parametrize("field", ["oper", "hdg"])
def test_an_operating_contractor_id_or_heading_one_beyond_int32_is_invalid(
    field: str, value: int
) -> None:
    raw = example_payload(**{field: value})

    reason = failure_reason(raw)

    assert reason is FailureReason.INVALID_PAYLOAD


# The record stores the negation of dl, so int32's minimum is refused and its negation is not.
@pytest.mark.parametrize("delay", [2147483647, -2147483647])
def test_a_raw_delay_whose_negation_fits_int32_is_accepted(delay: int) -> None:
    raw = example_payload(dl=delay)

    payload = parsed(raw)

    assert payload.raw_delay_seconds == delay


@pytest.mark.parametrize("delay", [2147483648, -2147483648])
def test_a_raw_delay_whose_negation_or_value_leaves_int32_is_invalid(delay: int) -> None:
    raw = example_payload(dl=delay)

    reason = failure_reason(raw)

    assert reason is FailureReason.INVALID_PAYLOAD


@pytest.mark.parametrize("event_time", ["9999-12-31T23:59:59-01:00", "0001-01-01T00:00:00+01:00"])
def test_an_event_time_that_utc_cannot_hold_is_invalid(event_time: str) -> None:
    raw = example_payload(tst=event_time)

    reason = failure_reason(raw)

    assert reason is FailureReason.INVALID_PAYLOAD


def test_an_event_time_at_the_last_second_utc_holds_is_accepted() -> None:
    raw = example_payload(tst="9999-12-31T23:59:59Z")

    payload = parsed(raw)

    assert payload.event_time == datetime(9999, 12, 31, 23, 59, 59, tzinfo=UTC)


def test_a_stop_payload_reads_its_scheduled_times_and_day_from_json_strings() -> None:
    payload = parsed_stop(example_stop_payload("ARS"))

    assert payload.scheduled_arrival_time == datetime(2026, 12, 7, 18, 0, tzinfo=UTC)
    assert payload.scheduled_departure_time == datetime(2026, 12, 7, 18, 1, 30, tzinfo=UTC)
    assert payload.operating_day == date(2019, 5, 23)


def test_a_stop_payload_may_carry_no_scheduled_time() -> None:
    payload = parsed_stop(example_stop_payload("ARS", ttarr=None, without=("ttdep",)))

    assert payload.scheduled_arrival_time is None
    assert payload.scheduled_departure_time is None


def test_a_stop_payload_takes_its_stop_as_text() -> None:
    """Both shapes are the contract (domain ADR 0003)."""
    raw = example_stop_payload("ARS", stop="1040129")

    payload = parsed_stop(raw)

    assert payload.stop_id == "1040129"


@pytest.mark.parametrize("field", ["ttarr", "ttdep"])
@pytest.mark.parametrize(
    "value", ["18:00", "2026-12-07T18:00:00", 1416308975, "9999-12-31T23:59:59-01:00"]
)
def test_a_scheduled_time_that_is_not_an_instant_utc_holds_is_invalid(
    field: str, value: object
) -> None:
    overrides = {field: value}
    raw = example_stop_payload("ARS", without=(), **overrides)

    result = parse_feed_payload(raw, EventType.ARRIVAL)

    assert result == ParseFailure(FailureReason.INVALID_PAYLOAD)
