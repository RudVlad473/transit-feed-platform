"""The built image's history reader answering past moments and gaps from the tables the same
image's processor wrote, with the reader's own read-only keys. The fixtures are in conftest.py.

A case's times are offsets from a base 10 minutes before it runs: all past, and inside the days the
history keeps. The gap case's base is 20 minutes before those, so that no other case's report falls
between its own two bursts, whichever case runs first.
"""

import json
import time
from collections.abc import Callable, Iterator
from datetime import UTC, datetime, timedelta
from functools import partial
from typing import Any

import pytest
from testcontainers.core.container import DockerContainer
from testcontainers.core.network import Network

from refinement_processor.tests.integration.conftest import (
    HttpAnswer,
    Platform,
    Record,
    framed_stop_events,
    key_of,
    raw_report,
    running_processor,
    stop_event,
)
from refinement_processor.tests.topic import Topic

# Over the default limit: the three cases took 121 s with their setup (2026-12-25), and the one that
# starts the containers may also wait STARTUP_TIMEOUT_SECONDS for the processor on a loaded host.
# ast-grep-ignore: raised-test-limit
pytestmark = pytest.mark.timeout(600)

POSITIONS = "lake.history.positions"
STOP_EVENTS = "lake.history.stop_events"
# How long the reader may answer that it cannot answer a moment yet, once its rows are archived,
# and may take to list a gap among them: it learns of new rows by its 10 s refresh.
UNAVAILABLE_SECONDS = 30

# One request for the past moment of a millisecond since the Unix epoch.
HistoryMomentReader = Callable[[int], HttpAnswer]
# One request for the history's bounds and gaps.
HistoryGapsReader = Callable[[], HttpAnswer]


@pytest.fixture(scope="module")
def platform(
    container_network: Network,
    kafka_bootstrap: str,
    registry_url: str,
    history_store: DockerContainer,
) -> Iterator[Platform]:
    """The two ends of a processor with a history."""
    with running_processor(container_network, kafka_bootstrap, registry_url) as (_, ends):
        yield ends


def base_time() -> datetime:
    return datetime.now(UTC).replace(microsecond=0) - timedelta(minutes=10)


def report_at(
    vehicle: str,
    base: datetime,
    seconds: int,
    *,
    latitude: float,
    ingest_seconds: int | None = None,
) -> Record:
    """A raw report with its Event time `seconds` after the base, ingested a second later."""
    ingested = seconds + 1 if ingest_seconds is None else ingest_seconds
    return raw_report(
        vehicle,
        0,
        latitude=latitude,
        event_time=base + timedelta(seconds=seconds),
        ingest_time=base + timedelta(seconds=ingested),
    )


def past_moment(reader: HistoryMomentReader, at: datetime) -> dict[str, Any]:
    """The reader's answer for `at`; asked again while it answers 503, for at most 30 s."""
    at_ms = int(at.timestamp()) * 1000
    deadline = time.monotonic() + UNAVAILABLE_SECONDS
    answer = reader(at_ms)
    while answer.status == 503 and time.monotonic() < deadline:
        time.sleep(1)
        answer = reader(at_ms)
    assert answer.status == 200, answer
    moment: dict[str, Any] = json.loads(answer.body)
    return moment


def wire_instant(base: datetime, seconds: int) -> str:
    """How the reader writes the instant `seconds` after the base."""
    return (base + timedelta(seconds=seconds)).strftime("%Y-%m-%dT%H:%M:%SZ")


def gaps_within(reader: HistoryGapsReader, first: datetime, last: datetime) -> list[Any]:
    """The gaps that start at or after `first` and end at or before `last`; asked again while
    there is none, for at most 30 s."""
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
    platform: Platform, history_gaps_reader: HistoryGapsReader
) -> None:
    vehicle = "09004"
    base = base_time() - timedelta(minutes=20)
    # Ingested 1 and 2 s after the base, then 63 and 64 s after it.
    offsets = [
        platform.publish(vehicle, report_at(vehicle, base, seconds, latitude=latitude))
        for seconds, latitude in ((0, 60.4000), (1, 60.4001), (62, 60.4010), (63, 60.4011))
    ]
    platform.archived(POSITIONS, offsets)

    gaps = gaps_within(history_gaps_reader, base, base + timedelta(seconds=64))

    assert [
        (datetime.fromisoformat(gap["start_time"]), datetime.fromisoformat(gap["end_time"]))
        for gap in gaps
    ] == [(base + timedelta(seconds=2), base + timedelta(seconds=63))]


def test_a_past_moment_holds_the_points_the_live_path_kept(
    platform: Platform, history_moment_reader: HistoryMomentReader
) -> None:
    vehicle = "09001"
    base = base_time()
    report = partial(report_at, vehicle, base)
    first = platform.frame(report(0, latitude=60.1700))

    offsets = [
        platform.send(key_of(vehicle), first),
        # The same record again.
        platform.send(key_of(vehicle), first),
        # The same place 2 s later.
        platform.publish(vehicle, report(2, latitude=60.1700)),
        platform.publish(vehicle, report(5, latitude=60.1703)),
        # 2 km in 3 s.
        platform.publish(vehicle, report(8, latitude=60.1900)),
        platform.publish(vehicle, report(12, latitude=60.1706)),
        # Ingested 181 s after its Event time.
        platform.publish(vehicle, report(15, latitude=60.1709, ingest_seconds=196)),
        platform.send(key_of(vehicle), b"not avro"),
        platform.publish(vehicle, report(25, latitude=60.1712)),
        # Older than the one that arrived before it.
        platform.publish(vehicle, report(20, latitude=60.1710)),
        platform.publish(vehicle, report(140, latitude=60.1715)),
        platform.publish(vehicle, report(150, latitude=60.1718)),
    ]
    live = platform.recorded(vehicle, base + timedelta(seconds=150))
    platform.archived(POSITIONS, offsets)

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
    platform: Platform, registry_url: str, history_moment_reader: HistoryMomentReader
) -> None:
    departed, standing = "09002", "09003"
    base = base_time()

    position_offsets = [
        platform.publish(departed, report_at(departed, base, 100, latitude=60.2000)),
        platform.publish(standing, report_at(standing, base, 110, latitude=60.3000)),
        platform.publish(departed, report_at(departed, base, 110, latitude=60.2003)),
        platform.publish(standing, report_at(standing, base, 118, latitude=60.3003)),
        platform.publish(departed, report_at(departed, base, 120, latitude=60.2006)),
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
        platform.send(key_of(str(event["vehicle_number"])), framed, topic=Topic.STOP_EVENT)
        for event, framed in zip(
            stop_events, framed_stop_events(registry_url, stop_events), strict=True
        )
    ]
    platform.archived(POSITIONS, position_offsets)
    platform.archived(STOP_EVENTS, stop_offsets)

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
