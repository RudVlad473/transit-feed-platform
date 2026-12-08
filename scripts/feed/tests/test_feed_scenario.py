"""The scenario contract: what is refused and what is published. Expected values are literals."""

import json
from datetime import UTC, datetime
from pathlib import Path

import pytest
from feed_scenario import (
    PublishedMessage,
    parse_scenario,
    render_scenario,
    scenario_schema,
)
from pydantic import ValidationError

PUBLISH_START = datetime(2026, 11, 25, 10, 0, 0, tzinfo=UTC)
BUS = {"operator_id": "9000", "vehicle_number": "00101", "mode": "bus"}
BUS_TOPIC = "/hfp/v2/journey/ongoing/vp/bus/9000/00101/1069/1/Emulator/00:00/0"
SCHEMA_FILE = Path(__file__).parents[3] / "contracts" / "scenario.schema.json"


def report(**changes: object) -> dict[str, object]:
    return {
        "kind": "position_report",
        "id": "a1",
        "vehicle": BUS,
        "event_seconds_before_start": 6,
        "latitude": 60.17,
        "longitude": 24.94,
    } | changes


def stop_report(**changes: object) -> dict[str, object]:
    return {
        "kind": "stop_report",
        "vehicle": BUS,
        "stop_event": "arrival",
        "stop_id": 1040129,
        "event_seconds_before_start": 10,
        "latitude": 60.17,
        "longitude": 24.94,
    } | changes


def scenario_json(*messages: dict[str, object]) -> bytes:
    return json.dumps({"messages": messages}).encode()


@pytest.mark.parametrize(
    ("stop_event", "topic", "payload"),
    [
        pytest.param(
            "arrival",
            "/hfp/v2/journey/ongoing/ars/bus/9000/00101/1069/1/Emulator/00:00/0",
            b'{"ARS":{"tst":"2026-11-25T09:59:50.000Z","lat":60.17,"long":24.94,'
            b'"stop":1040129,"ttarr":"2026-11-25T09:59:50.000Z"}}',
            id="arrival",
        ),
        pytest.param(
            "radius_entry",
            "/hfp/v2/journey/ongoing/arr/bus/9000/00101/1069/1/Emulator/00:00/0",
            b'{"ARR":{"tst":"2026-11-25T09:59:50.000Z","lat":60.17,"long":24.94,'
            b'"stop":1040129,"ttarr":"2026-11-25T09:59:50.000Z"}}',
            id="radius-entry",
        ),
        pytest.param(
            "departure",
            "/hfp/v2/journey/ongoing/dep/bus/9000/00101/1069/1/Emulator/00:00/0",
            b'{"DEP":{"tst":"2026-11-25T09:59:50.000Z","lat":60.17,"long":24.94,'
            b'"stop":1040129,"ttdep":"2026-11-25T09:59:50.000Z"}}',
            id="departure",
        ),
    ],
)
def test_render_publishes_a_stop_report_under_its_wire_event_type(
    stop_event: str, topic: str, payload: bytes
) -> None:
    scenario = parse_scenario(scenario_json(stop_report(stop_event=stop_event)))

    messages = render_scenario(scenario, PUBLISH_START)

    assert messages == [PublishedMessage(wait_seconds=0, topic=topic, payload=payload)]


def test_render_publishes_a_raw_payload_under_the_stop_event_it_names() -> None:
    scenario = parse_scenario(
        scenario_json({"kind": "raw", "vehicle": BUS, "stop_event": "departure", "payload": "x"})
    )

    (message,) = render_scenario(scenario, PUBLISH_START)

    assert message.topic == "/hfp/v2/journey/ongoing/dep/bus/9000/00101/1069/1/Emulator/00:00/0"


def test_render_stamps_a_report_before_the_publish_start() -> None:
    scenario = parse_scenario(scenario_json(report()))

    messages = render_scenario(scenario, PUBLISH_START)

    assert messages == [
        PublishedMessage(
            wait_seconds=0,
            topic=BUS_TOPIC,
            payload=b'{"VP":{"tst":"2026-11-25T09:59:54.000Z","lat":60.17,"long":24.94}}',
        )
    ]


def test_render_repeats_a_report_byte_for_byte_after_the_repeats_own_wait() -> None:
    scenario = parse_scenario(
        scenario_json(
            report(wait_seconds=0.5),
            report(id="a2", event_seconds_before_start=4),
            {"kind": "repeat", "repeats": "a1", "wait_seconds": 1.5},
        )
    )

    first, _, repeated = render_scenario(scenario, PUBLISH_START)

    assert (repeated.topic, repeated.payload) == (first.topic, first.payload)
    assert repeated.wait_seconds == 1.5


def test_render_writes_the_optional_fields_under_their_wire_names_and_keeps_null_position() -> None:
    scenario = parse_scenario(
        scenario_json(
            report(
                latitude=None,
                longitude=None,
                raw_delay_seconds=-42,
                operating_contractor_id=12,
                raw_direction="2",
                designation="551",
            )
        )
    )

    (message,) = render_scenario(scenario, PUBLISH_START)

    assert message.payload == (
        b'{"VP":{"tst":"2026-11-25T09:59:54.000Z","lat":null,"long":null,'
        b'"dl":-42,"oper":12,"dir":"2","desi":"551"}}'
    )


def test_render_publishes_a_raw_payload_unchanged_under_the_vehicles_topic() -> None:
    tram = {"operator_id": "0040", "vehicle_number": "00423", "mode": "tram"}
    scenario = parse_scenario(
        scenario_json({"kind": "raw", "vehicle": tram, "payload": ' {"VP":{"tst": '})
    )

    messages = render_scenario(scenario, PUBLISH_START)

    assert messages == [
        PublishedMessage(
            wait_seconds=0,
            topic="/hfp/v2/journey/ongoing/vp/tram/0040/00423/1069/1/Emulator/00:00/0",
            payload=b' {"VP":{"tst": ',
        )
    ]


@pytest.mark.parametrize(
    ("messages", "named_in_the_error"),
    [
        pytest.param(
            [report(vehicle=BUS | {"operator_id": "90"})], "operator_id", id="operator-id-90"
        ),
        pytest.param(
            [report(vehicle=BUS | {"vehicle_number": "101"})],
            "vehicle_number",
            id="vehicle-number-101",
        ),
        pytest.param([report(vehicle=BUS | {"mode": "plane"})], "mode", id="mode-plane"),
        pytest.param(
            [report(event_seconds_before_start=-1)],
            "event_seconds_before_start",
            id="time-after-the-publish-start",
        ),
        pytest.param([report(speed=3)], "speed\n  Extra inputs", id="unknown-field"),
        pytest.param(
            [report(), {"kind": "repeat", "repeats": "a2"}],
            "repeats no earlier report",
            id="repeat-naming-no-report",
        ),
        pytest.param([report(), report()], "is used twice", id="report-id-used-twice"),
        pytest.param(
            [report(event_seconds_before_start=86400.001)],
            "event_seconds_before_start",
            id="time-more-than-a-day-before-the-start",
        ),
        pytest.param([report(wait_seconds=-0.001)], "wait_seconds", id="negative-wait"),
        pytest.param([report(wait_seconds=3600.001)], "wait_seconds", id="wait-over-an-hour"),
        pytest.param([report(latitude=float("nan"))], "latitude", id="latitude-nan"),
        pytest.param([report(longitude=float("inf"))], "longitude", id="longitude-infinity"),
        pytest.param(
            [report(event_seconds_before_start="6")],
            "event_seconds_before_start",
            id="number-written-as-a-string",
        ),
        pytest.param([report(id="")], "id\n  String should have at least 1", id="empty-id"),
        pytest.param(
            [stop_report(stop_event="passing")],
            "stop_event\n  Input should be",
            id="unknown-stop-event",
        ),
        pytest.param(
            [{name: value for name, value in stop_report().items() if name != "stop_id"}],
            "stop_id\n  Field required",
            id="stop-report-without-a-stop",
        ),
    ],
)
def test_parse_refuses_an_invalid_scenario(
    messages: list[dict[str, object]], named_in_the_error: str
) -> None:
    raw = scenario_json(*messages)

    with pytest.raises(ValidationError, match=named_in_the_error):
        parse_scenario(raw)


@pytest.mark.parametrize(
    "changes",
    [
        pytest.param({"event_seconds_before_start": 0}, id="time-at-the-publish-start"),
        pytest.param({"event_seconds_before_start": 86400}, id="time-a-day-before-the-start"),
        pytest.param({"wait_seconds": 0}, id="no-wait"),
        pytest.param({"wait_seconds": 3600}, id="wait-of-an-hour"),
    ],
)
def test_parse_accepts_a_report_at_a_bound(changes: dict[str, object]) -> None:
    raw = scenario_json(report(**changes))

    scenario = parse_scenario(raw)

    assert len(scenario.messages) == 1


def test_the_committed_schema_equals_the_schema_of_the_model() -> None:
    committed = json.loads(SCHEMA_FILE.read_text(encoding="utf-8"))

    produced = json.loads(scenario_schema())

    assert committed == produced
