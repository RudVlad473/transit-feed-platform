"""The built image between a real Kafka and a real Schema Registry.

The fixtures and the `Platform` helper are in conftest.py. Reports go in on the raw topic, framed
as the ingest frames them, and what the processor kept is read from the Clean topic with the
Confluent deserializer. Nothing here imports pyspark. Each case has a Vehicle of its own and ends
with a newer report of that Vehicle: it is on the Clean topic after everything the processor
decided before it. The backlog's case is the exception: what it publishes after its Vehicle's
report is no frame, so none of it reaches the Clean topic, and it reads `/metrics` instead.
"""

import time
from datetime import UTC, date, datetime, timedelta

import pytest
from testcontainers.core.container import DockerContainer

from refinement_processor.tests.integration.conftest import (
    T0,
    Platform,
    get_from_processor,
    key_of,
    raw_report,
    values_by_label,
)

# Over the default limit: the restart case took 151 s on a loaded host (2026-12-07), and a case also
# pays for any container start before it.
# ast-grep-ignore: raised-test-limit
pytestmark = pytest.mark.timeout(600)

BACKLOG_TIMEOUT_SECONDS = 60


def test_a_copy_of_a_report_is_removed_and_the_newer_report_follows(platform: Platform) -> None:
    first = platform.frame(raw_report("01216", 0))
    newer = raw_report("01216", 2, latitude=60.1703)

    platform.send(key_of("01216"), first)
    platform.send(key_of("01216"), first)
    platform.publish("01216", newer)

    records = platform.recorded("01216", T0 + timedelta(seconds=2))
    assert [record["event_time"] for record in records] == [
        datetime(2026, 12, 1, 10, 0, 0, tzinfo=UTC),
        datetime(2026, 12, 1, 10, 0, 2, tzinfo=UTC),
    ]
    assert [record["rule_version"] for record in records] == [2, 2]
    assert [record["vehicle_number"] for record in records] == ["01216", "01216"]


def test_bytes_that_are_no_frame_and_a_frame_of_an_unknown_schema_id_are_skipped(
    platform: Platform,
) -> None:
    vehicle = "02001"
    frame = platform.frame(raw_report(vehicle, 0))
    unknown_schema_id = frame[:1] + (99999).to_bytes(4, "big") + frame[5:]

    platform.send(key_of(vehicle), b"\x07these bytes are no frame at all")
    platform.send(key_of(vehicle), unknown_schema_id)
    platform.send(None, platform.frame(raw_report(vehicle, 1, latitude=60.1701)))
    platform.send(key_of(vehicle), None)
    platform.send(key_of(vehicle), frame[:5])
    platform.send(key_of(vehicle), frame[:7])
    platform.publish(vehicle, raw_report(vehicle, 2, latitude=60.1703))

    records = platform.recorded(vehicle, T0 + timedelta(seconds=2))
    assert [record["event_time"] for record in records] == [
        datetime(2026, 12, 1, 10, 0, 2, tzinfo=UTC)
    ]
    assert platform.recorded_without_a_key() == []


def test_of_two_reports_with_one_event_time_the_earlier_offsets_position_is_kept(
    platform: Platform,
) -> None:
    vehicle = "02002"

    platform.publish(vehicle, raw_report(vehicle, 0, latitude=60.1700))
    platform.publish(vehicle, raw_report(vehicle, 0, latitude=60.1705))
    platform.publish(vehicle, raw_report(vehicle, 12, latitude=60.1706))

    records = platform.recorded(vehicle, T0 + timedelta(seconds=12))
    assert [(record["event_time"], record["latitude"]) for record in records] == [
        (datetime(2026, 12, 1, 10, 0, 0, tzinfo=UTC), 60.1700),
        (datetime(2026, 12, 1, 10, 0, 12, tzinfo=UTC), 60.1706),
    ]


def test_a_report_without_coordinates_comes_out_with_null_latitude_and_longitude(
    platform: Platform,
) -> None:
    vehicle = "02004"

    platform.publish(vehicle, raw_report(vehicle, 0))
    platform.publish(vehicle, raw_report(vehicle, 2, latitude=None, longitude=None))
    platform.publish(vehicle, raw_report(vehicle, 4, latitude=60.1703))

    records = platform.recorded(vehicle, T0 + timedelta(seconds=4))
    assert [
        (record["event_time"], record["latitude"], record["longitude"]) for record in records
    ] == [
        (datetime(2026, 12, 1, 10, 0, 0, tzinfo=UTC), 60.17, 24.94),
        (datetime(2026, 12, 1, 10, 0, 2, tzinfo=UTC), None, None),
        (datetime(2026, 12, 1, 10, 0, 4, tzinfo=UTC), 60.1703, 24.94),
    ]


def test_an_event_time_an_hour_after_the_ingest_time_is_capped_at_ingest_time_plus_5_seconds(
    platform: Platform,
) -> None:
    vehicle = "02005"

    platform.publish(vehicle, raw_report(vehicle, 3600, ingest_seconds=0))
    platform.publish(vehicle, raw_report(vehicle, 20))

    records = platform.recorded(vehicle, T0 + timedelta(seconds=20))
    assert [record["event_time"] for record in records] == [
        datetime(2026, 12, 1, 10, 0, 5, tzinfo=UTC),
        datetime(2026, 12, 1, 10, 0, 20, tzinfo=UTC),
    ]


def test_a_kept_report_changes_nothing_but_its_rule_version(platform: Platform) -> None:
    vehicle = "02006"
    # No field is null, so one the encode query leaves out cannot pass as the schema's default.
    report = raw_report(
        vehicle,
        0,
        operating_contractor_id=12,
        route_id="2550",
        designation="550",
        direction=1,
        headsign="Itis",
        operating_day=date(2026, 12, 1),
        start_time="12:00",
        stop_id="1234",
        heading_degrees=90,
        speed_ms=10.5,
        delay_seconds=-5,
    )

    platform.publish(vehicle, report)
    platform.publish(vehicle, raw_report(vehicle, 20))

    [kept, _] = platform.recorded(vehicle, T0 + timedelta(seconds=20))
    assert kept == {
        "operator_id": "0055",
        "vehicle_number": "02006",
        "operating_contractor_id": 12,
        "mode": "bus",
        "route_id": "2550",
        "designation": "550",
        "direction": 1,
        "headsign": "Itis",
        "operating_day": date(2026, 12, 1),
        "start_time": "12:00",
        "stop_id": "1234",
        "event_time": datetime(2026, 12, 1, 10, 0, 0, tzinfo=UTC),
        "ingest_time": datetime(2026, 12, 1, 10, 0, 1, tzinfo=UTC),
        "latitude": 60.17,
        "longitude": 24.94,
        "heading_degrees": 90,
        "speed_ms": 10.5,
        "delay_seconds": -5,
        "rule_version": 2,
    }


def test_after_a_restart_of_the_processor_a_copy_of_the_last_kept_report_is_still_dropped(
    platform: Platform,
) -> None:
    vehicle = "02007"

    platform.publish(vehicle, raw_report(vehicle, 0, speed_ms=10.0))
    platform.publish(vehicle, raw_report(vehicle, 2, latitude=60.1703, speed_ms=10.0))
    platform.recorded(vehicle, T0 + timedelta(seconds=2))
    platform.restart_processor()

    # Same Event time as the last kept report, a speed of its own to tell it from the original.
    platform.publish(vehicle, raw_report(vehicle, 2, latitude=60.1703, speed_ms=99.0))
    platform.publish(vehicle, raw_report(vehicle, 12, latitude=60.1704, speed_ms=10.0))

    # A micro-batch replayed after the restart may repeat records, so this asserts on the copy.
    records = platform.recorded(vehicle, T0 + timedelta(seconds=12))
    assert 99.0 not in [record["speed_ms"] for record in records]


def loopback_socket_states(processor: DockerContainer) -> list[str]:
    """The state of each TCP socket of the container whose other end is on 127.0.0.1."""
    code, output = processor.get_wrapped_container().exec_run(
        ["cat", "/proc/net/tcp", "/proc/net/tcp6"]
    )
    assert code == 0, output
    rows = [line.split() for line in output.decode().splitlines()]
    # Column 2 is the other end, column 3 the state; 0100007F is 127.0.0.1.
    return [row[3] for row in rows if row[2].split(":")[0].endswith("0100007F")]


def test_micro_batches_leave_no_socket_in_close_wait(
    platform: Platform, processor: DockerContainer
) -> None:
    vehicle = "02008"

    # Each report is waited for before the next, so each is in a micro-batch of its own.
    for seconds in range(0, 10, 2):
        report = raw_report(vehicle, seconds, latitude=60.17 + seconds / 10_000)
        platform.publish(vehicle, report)
        platform.recorded(vehicle, T0 + timedelta(seconds=seconds))

    states = loopback_socket_states(processor)
    # An established one (01) shows the reading finds the sockets, so no match is not a pass.
    assert "01" in states
    # 08 is CLOSE_WAIT. PySpark 4.1.3 left one per shuffle partition for every batch (SPARK-58932).
    assert states.count("08") == 0


def read_offsets_behind_until_caught_up(processor: DockerContainer) -> list[float]:
    """The live query's readings of how far behind it is, about one each 0.2 s.

    The reading ends once one above 0 has been followed by a 0, or when the time is up.
    """
    readings: list[float] = []
    deadline = time.monotonic() + BACKLOG_TIMEOUT_SECONDS
    while time.monotonic() < deadline:
        answer = get_from_processor(processor, "/metrics")
        by_query = values_by_label(answer, "query_offsets_behind_latest", "query")
        if "live-cleaning" in by_query:
            readings.append(by_query["live-cleaning"])
            if readings[-1] == 0 and max(readings) > 0:
                break
        time.sleep(0.2)
    return readings


def test_records_waiting_past_a_batchs_bound_show_as_offsets_behind_until_they_are_read(
    platform: Platform, processor: DockerContainer
) -> None:
    vehicle = "02009"
    platform.publish(vehicle, raw_report(vehicle, 0))
    platform.recorded(vehicle, T0)

    # Five batches of 10,000, the live query's bound, so the figure stays up for several triggers.
    platform.publish_frames([b"\x07these bytes are no frame at all"] * 50_000)

    readings = read_offsets_behind_until_caught_up(processor)
    assert max(readings, default=0) > 0
    assert readings[-1] == 0
