"""parse_topic: the HFP topic over its whole shape; the example is the HSL page's (fixture).

Level layout: `/hfp/v2/journey/<temporal>/<event>/<mode>/<operator>/<vehicle>/<route>/<dir>/
<headsign>/<start>/<next_stop>/<geohash_level>/<geohash...>`.
"""

import pytest

from hfp_feed_ingest.application.parsing.topic import TopicDescriptors, parse_topic
from hfp_feed_ingest.domain.event_type import EventType, IgnoredEventType
from hfp_feed_ingest.domain.mode import IgnoredMode, Mode
from hfp_feed_ingest.domain.parse_failure import FailureReason, ParseFailure
from hfp_feed_ingest.tests.hsl_example import example_topic


def topic(
    *,
    temporal: str = "ongoing",
    event: str = "vp",
    mode: str = "bus",
    operator: str = "0055",
    vehicle: str = "01216",
    route: str = "1069",
    headsign: str = "Malmi",
    next_stop: str = "1130106",
) -> str:
    return (
        f"/hfp/v2/journey/{temporal}/{event}/{mode}/{operator}/{vehicle}/{route}/1/{headsign}"
        f"/07:20/{next_stop}/2/60;24/19/73/44"
    )


def descriptors(raw_topic: str) -> TopicDescriptors:
    result = parse_topic(raw_topic)
    assert isinstance(result, TopicDescriptors)
    return result


def failure_reason(raw_topic: str) -> FailureReason:
    result = parse_topic(raw_topic)
    assert isinstance(result, ParseFailure)
    return result.reason


def test_parse_topic_reads_the_documented_example() -> None:
    raw_topic = example_topic()

    result = descriptors(raw_topic)

    assert result == TopicDescriptors(
        event_type=EventType.POSITION_REPORT,
        mode=Mode.BUS,
        operator_id="0055",
        vehicle_number="01216",
        route_id="1069",
        headsign="Malmi",
        start_time="07:20",
        next_stop="1130106",
    )


def test_parse_topic_keeps_the_zero_padding_of_operator_and_vehicle() -> None:
    result = descriptors(topic(operator="0012", vehicle="00007"))

    assert (result.operator_id, result.vehicle_number) == ("0012", "00007")


@pytest.mark.parametrize(
    ("level", "mode"),
    [
        ("bus", Mode.BUS),
        ("tram", Mode.TRAM),
        ("train", Mode.TRAIN),
        ("metro", Mode.METRO),
        ("ferry", Mode.FERRY),
    ],
)
def test_parse_topic_reads_every_mode(level: str, mode: Mode) -> None:
    raw_topic = topic(mode=level)

    result = descriptors(raw_topic)

    assert result.mode is mode


@pytest.mark.parametrize("level", ["BUS", "", "plane"])
def test_unknown_mode_is_an_invalid_topic(level: str) -> None:
    raw_topic = topic(mode=level)

    reason = failure_reason(raw_topic)

    assert reason is FailureReason.INVALID_TOPIC


@pytest.mark.parametrize(
    ("level", "mode"), [("ubus", IgnoredMode.UBUS), ("robot", IgnoredMode.ROBOT)]
)
def test_a_mode_of_the_feed_that_is_not_mapped_is_returned_as_ignored(
    level: str, mode: IgnoredMode
) -> None:
    raw_topic = topic(mode=level)

    result = parse_topic(raw_topic)

    assert result is mode


@pytest.mark.parametrize(
    ("level", "event_type"),
    [("vp", EventType.POSITION_REPORT), ("arr", EventType.ARR), ("dep", EventType.DEPARTURE)],
)
def test_parse_topic_reads_the_three_supported_event_types(
    level: str, event_type: EventType
) -> None:
    raw_topic = topic(event=level)

    result = descriptors(raw_topic)

    assert result.event_type is event_type


@pytest.mark.parametrize(
    ("level", "event_type"),
    [
        ("due", IgnoredEventType.DUE),
        ("pde", IgnoredEventType.PDE),
        ("pas", IgnoredEventType.PAS),
        ("wait", IgnoredEventType.WAIT),
        ("doo", IgnoredEventType.DOO),
        ("doc", IgnoredEventType.DOC),
        ("tlr", IgnoredEventType.TLR),
        ("tla", IgnoredEventType.TLA),
        ("da", IgnoredEventType.DA),
        ("dout", IgnoredEventType.DOUT),
        ("ba", IgnoredEventType.BA),
        ("bout", IgnoredEventType.BOUT),
        ("vja", IgnoredEventType.VJA),
        ("vjout", IgnoredEventType.VJOUT),
    ],
)
def test_parse_topic_names_each_unwanted_event_type(
    level: str, event_type: IgnoredEventType
) -> None:
    raw_topic = topic(event=level)

    result = parse_topic(raw_topic)

    assert result is event_type


@pytest.mark.parametrize("level", ["VP", "DUE", "vpx", "", "nonsense"])
def test_a_level_that_is_no_event_type_is_an_invalid_topic(level: str) -> None:
    raw_topic = topic(event=level)

    reason = failure_reason(raw_topic)

    assert reason is FailureReason.INVALID_TOPIC


@pytest.mark.parametrize(
    "operator", ["55", "00055", "abcd", "", "005 ", "\u0660\u0660\u0665\u0665"]
)
def test_operator_id_that_is_not_four_digits_is_invalid(operator: str) -> None:
    raw_topic = topic(operator=operator)

    reason = failure_reason(raw_topic)

    assert reason is FailureReason.INVALID_TOPIC


@pytest.mark.parametrize("vehicle", ["1216", "001216", "0121a", "", "-1216"])
def test_vehicle_number_that_is_not_five_digits_is_invalid(vehicle: str) -> None:
    raw_topic = topic(vehicle=vehicle)

    reason = failure_reason(raw_topic)

    assert reason is FailureReason.INVALID_TOPIC


def test_trailing_newline_in_a_level_is_invalid() -> None:
    raw_topic = topic(vehicle="01216\n")

    reason = failure_reason(raw_topic)

    assert reason is FailureReason.INVALID_TOPIC


@pytest.mark.parametrize(
    "raw_topic",
    [
        "",
        "/",
        "hfp/v2/journey/ongoing/vp/bus/0055/01216/1069/1/Malmi/07:20/1130106",
        "/hfp/v3/journey/ongoing/vp/bus/0055/01216/1069/1/Malmi/07:20/1130106",
        "/gtfsrt/v2/journey/ongoing/vp/bus/0055/01216/1069/1/Malmi/07:20/1130106",
        "/hfp/v2/deadrun/ongoing/vp/bus/0055/01216/1069/1/Malmi/07:20/1130106",
        "/hfp/v2/journey/ongoing/vp/bus/0055/01216",
        "/hfp/v2/journey/ongoing/vp/bus/0055/01216/1069/1/Malmi/07:20",
    ],
)
def test_malformed_topic_is_invalid(raw_topic: str) -> None:
    reason = failure_reason(raw_topic)

    assert reason is FailureReason.INVALID_TOPIC


def test_topic_with_exactly_the_levels_up_to_next_stop_parses() -> None:
    result = descriptors("/hfp/v2/journey/ongoing/vp/bus/0055/01216/1069/1/Malmi/07:20/1130106")

    assert result.next_stop == "1130106"


def test_upcoming_journey_is_an_invalid_topic() -> None:
    raw_topic = topic(temporal="upcoming")

    reason = failure_reason(raw_topic)

    assert reason is FailureReason.INVALID_TOPIC


def test_empty_levels_after_the_vehicle_are_carried_as_absence() -> None:
    result = descriptors(topic(route="", headsign="", next_stop=""))

    assert result.route_id is None
    assert result.headsign is None
    assert result.next_stop is None
