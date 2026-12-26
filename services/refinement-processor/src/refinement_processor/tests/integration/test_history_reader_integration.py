"""The built image's history reader answering past moments and gaps from the tables the same
image's processor wrote, with the reader's own read-only keys.

A case's times are offsets from a base in the recent past, inside the days the history keeps. The
gap case's base lies further back, so that no other case's report falls between its own two bursts,
whichever case runs first.
"""

import json
import time
from collections.abc import Callable
from datetime import datetime, timedelta
from functools import partial
from typing import Any

import pytest

from refinement_processor.tests.integration.conftest import (
    UNAVAILABLE_SECONDS,
    HttpAnswer,
    Platform,
    answer_once_available,
    base_time,
    framed_stop_events,
    key_of,
    report_at,
    stop_event,
)
from refinement_processor.tests.topic import Topic

# Over the default limit: the four cases took 105 s with their setup (2026-12-26), and the one that
# starts the containers may also wait STARTUP_TIMEOUT_SECONDS for the processor on a loaded host.
# ast-grep-ignore: raised-test-limit
pytestmark = pytest.mark.timeout(600)

POSITIONS = "lake.history.positions"
STOP_EVENTS = "lake.history.stop_events"

# One request for the past moment of a millisecond since the Unix epoch.
HistoryMomentReader = Callable[[int], HttpAnswer]
HistoryGapsReader = Callable[[], HttpAnswer]


def past_moment(reader: HistoryMomentReader, at: datetime) -> dict[str, Any]:
    """The reader's moment for `at` cut to a whole second; asked again while it answers 503."""
    at_ms = int(at.timestamp()) * 1000
    answer = answer_once_available(partial(reader, at_ms))
    assert answer.status == 200, answer
    moment: dict[str, Any] = json.loads(answer.body)
    return moment


def publish_closing_report(platform: Platform, base: datetime, moment_seconds: int) -> int:
    """Publishes a report ingested a whole look-ahead (60 s) after the moment: the reader answers
    the moment only once it has one that late. Its Vehicle is no case's own; answers its offset."""
    vehicle = "09010"
    report = report_at(vehicle, base, moment_seconds + 59, latitude=60.9000)
    return platform.publish(vehicle, report)


def wire_instant(base: datetime, seconds: int) -> str:
    """How the reader writes the instant `seconds` after the base."""
    return (base + timedelta(seconds=seconds)).strftime("%Y-%m-%dT%H:%M:%SZ")


def gaps_within(reader: HistoryGapsReader, first: datetime, last: datetime) -> list[Any]:
    """The gaps that start at or after `first` and end at or before `last`; asked again while
    there is none, for at most UNAVAILABLE_SECONDS."""
    deadline = time.monotonic() + UNAVAILABLE_SECONDS
    while True:
        answer = reader()
        assert answer.status == 200, answer
        gaps = [
            gap
            for gap in json.loads(answer.body)["gaps"]
            if datetime.fromisoformat(gap["start_time"]) >= first
            and datetime.fromisoformat(gap["end_time"]) <= last
        ]
        if gaps or time.monotonic() >= deadline:
            return gaps
        time.sleep(1)


def test_the_gaps_list_a_stretch_of_61_s_between_two_bursts_of_reports(
    history_platform: Platform, history_gaps_reader: HistoryGapsReader
) -> None:
    vehicle = "09004"
    base = base_time() - timedelta(minutes=20)
    # Ingested 1 and 2 s after the base, then 63 and 64 s after it.
    offsets = [
        history_platform.publish(vehicle, report_at(vehicle, base, seconds, latitude=latitude))
        for seconds, latitude in ((0, 60.4000), (1, 60.4001), (62, 60.4010), (63, 60.4011))
    ]
    history_platform.archived(POSITIONS, offsets)

    gaps = gaps_within(history_gaps_reader, base, base + timedelta(seconds=64))

    assert [
        (datetime.fromisoformat(gap["start_time"]), datetime.fromisoformat(gap["end_time"]))
        for gap in gaps
    ] == [(base + timedelta(seconds=2), base + timedelta(seconds=63))]


def wait_until_recorded_to(reader: HistoryGapsReader, instant: datetime) -> bool:
    """Whether the reader's `recorded_until` reaches `instant`; asked again while it does not, for
    at most UNAVAILABLE_SECONDS."""
    deadline = time.monotonic() + UNAVAILABLE_SECONDS
    while True:
        answer = reader()
        assert answer.status == 200, answer
        until = json.loads(answer.body)["recorded_until"]
        if until is not None and datetime.fromisoformat(until) >= instant:
            return True
        if time.monotonic() >= deadline:
            return False
        time.sleep(1)


def test_a_moment_within_a_look_ahead_of_the_newest_recorded_report_is_refused(
    history_platform: Platform,
    history_moment_reader: HistoryMomentReader,
    history_gaps_reader: HistoryGapsReader,
) -> None:
    vehicle = "09007"
    # Later than every other case's reports, so none of them makes this moment answerable.
    base = base_time() + timedelta(minutes=5)
    offsets = [
        history_platform.publish(vehicle, report_at(vehicle, base, seconds, latitude=latitude))
        for seconds, latitude in ((0, 60.5000), (10, 60.5003))
    ]
    history_platform.archived(POSITIONS, offsets)
    # The newest Ingest time is 11 s after the base: the reader has the rows once its
    # recorded_until reaches a look-ahead (60 s) before that.
    assert wait_until_recorded_to(history_gaps_reader, base - timedelta(seconds=49))

    answer = history_moment_reader(int((base + timedelta(seconds=10)).timestamp()) * 1000)

    assert answer.status == 503, answer


def test_a_past_moment_holds_the_points_the_live_path_kept(
    history_platform: Platform, history_moment_reader: HistoryMomentReader
) -> None:
    vehicle = "09001"
    base = base_time()
    report = partial(report_at, vehicle, base)
    first = history_platform.frame(report(0, latitude=60.1700))

    offsets = [
        history_platform.send(key_of(vehicle), first),
        history_platform.send(key_of(vehicle), first),
        # The same place 2 s later.
        history_platform.publish(vehicle, report(2, latitude=60.1700)),
        history_platform.publish(vehicle, report(5, latitude=60.1703)),
        # 2 km in 3 s.
        history_platform.publish(vehicle, report(8, latitude=60.1900)),
        history_platform.publish(vehicle, report(12, latitude=60.1706)),
        # Ingested 181 s after its Event time.
        history_platform.publish(vehicle, report(15, latitude=60.1709, ingest_seconds=196)),
        history_platform.send(key_of(vehicle), b"not avro"),
        history_platform.publish(vehicle, report(25, latitude=60.1712)),
        # Older than the one that arrived before it.
        history_platform.publish(vehicle, report(20, latitude=60.1710)),
        history_platform.publish(vehicle, report(140, latitude=60.1715)),
        history_platform.publish(vehicle, report(150, latitude=60.1718)),
        publish_closing_report(history_platform, base, 150),
    ]
    live = history_platform.recorded(vehicle, base + timedelta(seconds=150))
    history_platform.archived(POSITIONS, offsets)

    moment = past_moment(history_moment_reader, base + timedelta(seconds=150))

    [listed] = [each for each in moment["vehicles"] if each["vehicle_number"] == vehicle]
    base_ms = int(base.timestamp()) * 1000
    past_offsets = [(time_ms - base_ms) / 1000 for time_ms, _, _ in listed["points"]]
    live_offsets = [
        (datetime.fromisoformat(str(record["event_time"])) - base).total_seconds()
        for record in live
    ]
    assert past_offsets == [0, 5, 12, 25, 140, 150]
    assert live_offsets == [0, 5, 12, 25, 140, 150]


def test_a_past_moment_holds_the_running_and_the_ended_halt(
    history_platform: Platform, registry_url: str, history_moment_reader: HistoryMomentReader
) -> None:
    departed, standing = "09002", "09003"
    base = base_time()

    position_offsets = [
        history_platform.publish(departed, report_at(departed, base, 100, latitude=60.2000)),
        history_platform.publish(standing, report_at(standing, base, 110, latitude=60.3000)),
        history_platform.publish(departed, report_at(departed, base, 110, latitude=60.2003)),
        history_platform.publish(standing, report_at(standing, base, 118, latitude=60.3003)),
        history_platform.publish(departed, report_at(departed, base, 120, latitude=60.2006)),
        publish_closing_report(history_platform, base, 120),
    ]
    stop_events = [
        stop_event(
            vehicle,
            event_type,
            event_time=base + timedelta(seconds=seconds),
            ingest_time=base + timedelta(seconds=seconds + 1),
            latitude=latitude,
            longitude=longitude,
        )
        for vehicle, event_type, seconds, latitude, longitude in (
            (departed, "ARS", 105, 60.2001, 24.9401),
            (departed, "DEP", 115, 60.2002, 24.9403),
            (standing, "ARS", 112, 60.3001, 24.9402),
        )
    ]
    stop_offsets = [
        history_platform.send(key_of(str(event["vehicle_number"])), framed, topic=Topic.STOP_EVENT)
        for event, framed in zip(
            stop_events, framed_stop_events(registry_url, stop_events), strict=True
        )
    ]
    history_platform.archived(POSITIONS, position_offsets)
    history_platform.archived(STOP_EVENTS, stop_offsets)

    moment = past_moment(history_moment_reader, base + timedelta(seconds=120))

    assert moment["halts"] == [
        {
            "operator_id": "0055",
            "vehicle_number": "09003",
            "mode": "bus",
            "event_time": wire_instant(base, 112),
            "latitude": 60.3001,
            "longitude": 24.9402,
        }
    ]
    assert moment["ended_halts"] == [
        {
            "operator_id": "0055",
            "vehicle_number": "09002",
            "mode": "bus",
            "event_time": wire_instant(base, 105),
            "end_time": wire_instant(base, 115),
            "latitude": 60.2001,
            "longitude": 24.9401,
        }
    ]
