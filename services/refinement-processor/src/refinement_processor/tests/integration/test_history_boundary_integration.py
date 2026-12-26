"""The built console-server image answering from the built image's history reader, over the tables
the same image's processor wrote. Console-server's consumer is off, so every answer comes from the
reader.
"""

import json
from collections.abc import Callable
from datetime import UTC, datetime, timedelta
from functools import partial
from typing import NamedTuple

import pytest
from testcontainers.core.container import DockerContainer

from refinement_processor.log import LogEvent
from refinement_processor.tests.integration.conftest import (
    HttpAnswer,
    Platform,
    answer_once_available,
    answer_to,
    base_time,
    fetch_logged_events,
    report_at,
)

# Over the default limit: the three cases took 140 s with their setup (2026-12-25), and the one that
# starts the containers may also wait STARTUP_TIMEOUT_SECONDS for the processor on a loaded host.
# ast-grep-ignore: raised-test-limit
pytestmark = pytest.mark.timeout(600)

POSITIONS = "lake.history.positions"


class RecordedHistory(NamedTuple):
    # The instant the reports' times are offsets from.
    base: datetime
    # What console-server answered for the last report's Event time, once it could.
    first_answer: HttpAnswer


def lookup(console_url: str, at: datetime) -> HttpAnswer:
    """One request to console-server for the past moment `at`, to the millisecond."""
    instant = at.replace(tzinfo=None).isoformat(timespec="milliseconds")
    return answer_to(f"{console_url}/api/v1/snapshots:lookup?at={instant}Z")


@pytest.fixture(scope="module")
def recorded_history(
    history_platform: Platform,
    history_moment_reader: Callable[[int], HttpAnswer],
    console_server: str,
) -> RecordedHistory:
    """A Vehicle's reports from the base on and an earlier one of another Vehicle, archived and
    known to the history reader."""
    base = base_time()
    offsets = [
        history_platform.publish(vehicle, report_at(vehicle, base, seconds, latitude=latitude))
        for vehicle, seconds, latitude in (
            ("09006", -200, 60.1500),
            ("09005", 0.123, 60.1700),
            ("09005", 5.234, 60.1703),
            ("09005", 10.345, 60.1706),
            ("09005", 15.456, 60.1709),
            ("09005", 20.567, 60.1712),
            # Ingested 60 s after the last: the reader answers a moment once it has a report that
            # much later. No longer than the gap limit, so no gap.
            ("09006", 80.567, 60.1500),
        )
    ]
    history_platform.archived(POSITIONS, offsets)
    # The reader is asked for the newest moment it can answer, a look-ahead before the newest Ingest
    # time published, which it answers only once it knows every row. It is not the instant a case
    # asks, so the reader's log of that one is console-server's doing.
    newest_answerable_ms = int(base.timestamp()) * 1000 + 21_567
    known = answer_once_available(partial(history_moment_reader, newest_answerable_ms))
    assert known.status == 200, known
    last_report = base + timedelta(seconds=20.567)
    first_answer = answer_once_available(partial(lookup, console_server, last_report))
    return RecordedHistory(base, first_answer)


def test_the_lookup_gives_a_vehicle_its_five_published_points_to_the_millisecond(
    recorded_history: RecordedHistory,
    console_server: str,
    history_reader_container: DockerContainer,
) -> None:
    base = recorded_history.base

    answer = answer_once_available(
        partial(lookup, console_server, base + timedelta(seconds=20.567))
    )

    assert answer.status == 200, answer
    moment = json.loads(answer.body)
    [listed] = moment["vehicles"]
    base_ms = int(base.timestamp()) * 1000
    assert listed["vehicle_number"] == "09005"
    assert [
        (time_ms - base_ms, latitude, longitude)
        for time_ms, latitude, longitude in listed["points"]
    ] == [
        (123, 60.1700, 24.94),
        (5_234, 60.1703, 24.94),
        (10_345, 60.1706, 24.94),
        (15_456, 60.1709, 24.94),
        (20_567, 60.1712, 24.94),
    ]
    assert moment == json.loads(recorded_history.first_answer.body)
    # A buffer would answer the same points: only the reader's log shows who was asked.
    reads = fetch_logged_events(history_reader_container, LogEvent.HISTORY_MOMENT_READ)
    assert str(base_ms + 20_567) in {read["at"] for read in reads}


def test_the_recording_history_has_no_gap_inside_the_published_reports(
    recorded_history: RecordedHistory, console_server: str
) -> None:
    base = recorded_history.base

    answer = answer_once_available(partial(answer_to, f"{console_server}/api/v1/recordingHistory"))

    assert answer.status == 200, answer
    history = json.loads(answer.body)
    # The times of this route are Ingest times, each a second after its report's Event time.
    earlier_report = base - timedelta(seconds=199)
    assert datetime.fromisoformat(history["history_start"]) <= base + timedelta(seconds=0.123)
    assert datetime.fromisoformat(history["recorded_until"]) == base + timedelta(seconds=21.567)
    assert [
        (datetime.fromisoformat(gap["start_time"]), datetime.fromisoformat(gap["end_time"]))
        for gap in history["gaps"]
        if datetime.fromisoformat(gap["start_time"]) >= earlier_report
    ] == [(earlier_report, base + timedelta(seconds=1.123))]


def test_the_lookup_answers_404_for_a_moment_8_days_old(
    recorded_history: RecordedHistory, console_server: str
) -> None:
    moment = datetime.now(UTC) - timedelta(days=8)

    answer = answer_once_available(partial(lookup, console_server, moment))

    assert answer.status == 404, answer
