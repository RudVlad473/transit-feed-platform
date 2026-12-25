"""halt_rows.sql, position_rows.sql and ingest_buckets.sql, run unmodified by an in-process DuckDB
over literal rows."""

from collections.abc import Iterator
from datetime import UTC, datetime
from itertools import count
from pathlib import Path

import duckdb
import pytest

from refinement_processor.adapters.outbound.iceberg.history_rows import (
    fetch_halt_rows,
    fetch_ingest_buckets,
    fetch_position_rows,
)
from refinement_processor.domain.past_moment import EndedHalt, HaltRead, Halts, RunningHalt
from refinement_processor.domain.recording_gaps import IngestBucket, IngestScan

# T; the other times are written against it.
AT_MS = 10_000_000
# A look-back of 60 minutes, a look-ahead of 60 s, a trail of 180 s and a cap of 5 s.
READ = HaltRead(
    at_ms=AT_MS,
    ingest_from_ms=AT_MS - 3_600_000,
    ingest_to_ms=AT_MS + 60_000,
    ended_from_ms=AT_MS - 180_000,
    max_event_ahead_ms=5_000,
)
TABLE_SQL = Path(__file__).with_name("history_tables.sql")


@pytest.fixture
def lake() -> Iterator[duckdb.DuckDBPyConnection]:
    with duckdb.connect() as connection:
        connection.execute(TABLE_SQL.read_text(encoding="utf-8"))
        yield connection


class StopEvents:
    """Adds stop events to the table, each appended after the one added before it."""

    def __init__(self, connection: duckdb.DuckDBPyConnection) -> None:
        self._table = connection.table("lake.history.stop_events")
        self._offsets = count()

    def add(
        self,
        event_type: str,
        time_ms: int | None,
        *,
        vehicle: tuple[str, str] = ("0022", "01216"),
        mode: str = "bus",
        ingest_ms: int | None = None,
        appended_ms: int | None = None,
        offset: int | None = None,
        latitude: float | None = 60.17,
        longitude: float | None = 24.94,
    ) -> None:
        ingest_ms = ingest_ms if ingest_ms is not None else time_ms or AT_MS
        next_offset = next(self._offsets)
        row: list[object] = [
            event_type,
            *vehicle,
            mode,
            None if time_ms is None else _instant(time_ms),
            _instant(ingest_ms),
            latitude,
            longitude,
            next_offset if offset is None else offset,
            _instant(appended_ms if appended_ms is not None else ingest_ms),
        ]
        self._table.insert(row)


def _instant(time_ms: int) -> datetime:
    return datetime.fromtimestamp(time_ms / 1000, UTC)


@pytest.fixture
def stop_events(lake: duckdb.DuckDBPyConnection) -> StopEvents:
    return StopEvents(lake)


def add_position(
    lake: duckdb.DuckDBPyConnection,
    ingest_ms: int | None,
    *,
    appended_ms: int,
    vehicle: tuple[str, str] = ("0022", "01216"),
    mode: str = "bus",
    event_ms: int | None = 9_999_000,
    latitude: float | None = 60.17,
    longitude: float | None = 24.94,
    offset: int = 0,
) -> None:
    row: list[object] = [
        *vehicle,
        mode,
        None if event_ms is None else _instant(event_ms),
        None if ingest_ms is None else _instant(ingest_ms),
        latitude,
        longitude,
        offset,
        _instant(appended_ms),
    ]
    lake.table("lake.history.positions").insert(row)


def running(
    arrival_ms: int,
    *,
    vehicle: tuple[str, str] = ("0022", "01216"),
    latitude: float = 60.17,
) -> RunningHalt:
    return RunningHalt(*vehicle, "bus", arrival_ms, latitude, 24.94)


def ended(arrival_ms: int, departure_ms: int, *, mode: str = "bus") -> EndedHalt:
    return EndedHalt("0022", "01216", mode, arrival_ms, departure_ms, 60.17, 24.94)


class TestFetchHaltRows:
    @pytest.mark.parametrize(
        ("arrival_ms", "halts"),
        [(AT_MS, Halts(running=(running(AT_MS),))), (AT_MS + 1, Halts())],
    )
    def test_an_arrival_at_or_before_the_moment_is_a_running_halt(
        self,
        lake: duckdb.DuckDBPyConnection,
        stop_events: StopEvents,
        arrival_ms: int,
        halts: Halts,
    ) -> None:
        stop_events.add("ARS", arrival_ms)

        assert fetch_halt_rows(lake, READ) == halts

    @pytest.mark.parametrize(
        ("departure_ms", "halts"),
        [
            (AT_MS, Halts(ended=(ended(AT_MS - 200_000, AT_MS),))),
            (AT_MS - 180_000, Halts(ended=(ended(AT_MS - 200_000, AT_MS - 180_000),))),
            (AT_MS - 180_001, Halts()),
            # Still standing at the moment.
            (AT_MS + 1, Halts(running=(running(AT_MS - 200_000),))),
        ],
    )
    def test_a_halt_is_ended_when_its_departure_lies_in_the_trail(
        self,
        lake: duckdb.DuckDBPyConnection,
        stop_events: StopEvents,
        departure_ms: int,
        halts: Halts,
    ) -> None:
        stop_events.add("ARS", AT_MS - 200_000)
        # A departure carries no place that is used: the halt is where it arrived.
        stop_events.add("DEP", departure_ms, latitude=None, longitude=None)

        assert fetch_halt_rows(lake, READ) == halts

    def test_an_ended_halt_has_the_mode_of_its_departure(
        self, lake: duckdb.DuckDBPyConnection, stop_events: StopEvents
    ) -> None:
        stop_events.add("ARS", AT_MS - 20_000)
        stop_events.add("DEP", AT_MS - 10_000, mode="tram")

        halts = Halts(ended=(ended(AT_MS - 20_000, AT_MS - 10_000, mode="tram"),))
        assert fetch_halt_rows(lake, READ) == halts

    @pytest.mark.parametrize("departure_ms", [AT_MS - 20_000, AT_MS - 30_000])
    def test_a_stop_event_no_newer_than_one_that_arrived_before_it_changes_nothing(
        self, lake: duckdb.DuckDBPyConnection, stop_events: StopEvents, departure_ms: int
    ) -> None:
        stop_events.add("ARS", AT_MS - 20_000)
        stop_events.add("DEP", departure_ms, ingest_ms=AT_MS - 10_000)

        assert fetch_halt_rows(lake, READ) == Halts(running=(running(AT_MS - 20_000),))

    def test_stop_events_count_in_the_order_they_arrived_not_the_order_of_their_times(
        self, lake: duckdb.DuckDBPyConnection, stop_events: StopEvents
    ) -> None:
        stop_events.add("ARS", AT_MS - 30_000)
        stop_events.add("DEP", AT_MS - 10_000)
        stop_events.add("ARS", AT_MS - 20_000, ingest_ms=AT_MS - 5_000)

        halts = Halts(ended=(ended(AT_MS - 30_000, AT_MS - 10_000),))
        assert fetch_halt_rows(lake, READ) == halts

    def test_a_row_appended_later_counts_as_later_whatever_its_offset(
        self, lake: duckdb.DuckDBPyConnection, stop_events: StopEvents
    ) -> None:
        # A topic created again starts its offsets over.
        stop_events.add("ARS", AT_MS - 30_000, offset=100)
        stop_events.add("DEP", AT_MS - 10_000, offset=1)

        halts = Halts(ended=(ended(AT_MS - 30_000, AT_MS - 10_000),))
        assert fetch_halt_rows(lake, READ) == halts

    def test_rows_appended_together_count_in_the_order_of_their_offsets(
        self, lake: duckdb.DuckDBPyConnection, stop_events: StopEvents
    ) -> None:
        together = AT_MS - 1_000
        stop_events.add("DEP", AT_MS - 10_000, offset=2, appended_ms=together)
        stop_events.add("ARS", AT_MS - 30_000, offset=1, appended_ms=together)

        halts = Halts(ended=(ended(AT_MS - 30_000, AT_MS - 10_000),))
        assert fetch_halt_rows(lake, READ) == halts

    def test_an_event_time_further_ahead_than_the_cap_counts_as_the_cap(
        self, lake: duckdb.DuckDBPyConnection, stop_events: StopEvents
    ) -> None:
        stop_events.add("ARS", AT_MS + 60_000, ingest_ms=AT_MS - 10_000)

        assert fetch_halt_rows(lake, READ) == Halts(running=(running(AT_MS - 5_000),))

    @pytest.mark.parametrize(
        ("latitude", "longitude"), [(None, 24.94), (60.18, None), (float("nan"), 24.94)]
    )
    def test_an_arrival_with_no_place_is_skipped(
        self,
        lake: duckdb.DuckDBPyConnection,
        stop_events: StopEvents,
        latitude: float | None,
        longitude: float | None,
    ) -> None:
        stop_events.add("ARS", AT_MS - 20_000)
        stop_events.add("ARS", AT_MS - 10_000, latitude=latitude, longitude=longitude)

        assert fetch_halt_rows(lake, READ) == Halts(running=(running(AT_MS - 20_000),))

    def test_an_event_with_no_event_time_is_skipped(
        self, lake: duckdb.DuckDBPyConnection, stop_events: StopEvents
    ) -> None:
        stop_events.add("ARS", AT_MS - 20_000)
        stop_events.add("DEP", None, ingest_ms=AT_MS - 10_000)

        assert fetch_halt_rows(lake, READ) == Halts(running=(running(AT_MS - 20_000),))

    def test_entering_a_stops_radius_is_neither_an_arrival_nor_a_departure(
        self, lake: duckdb.DuckDBPyConnection, stop_events: StopEvents
    ) -> None:
        stop_events.add("ARS", AT_MS - 20_000)
        stop_events.add("ARR", AT_MS - 10_000)

        assert fetch_halt_rows(lake, READ) == Halts(running=(running(AT_MS - 20_000),))

    def test_a_second_arrival_with_no_departure_moves_the_halt(
        self, lake: duckdb.DuckDBPyConnection, stop_events: StopEvents
    ) -> None:
        stop_events.add("ARS", AT_MS - 30_000)
        stop_events.add("ARS", AT_MS - 10_000, latitude=60.18)

        halts = Halts(running=(running(AT_MS - 10_000, latitude=60.18),))
        assert fetch_halt_rows(lake, READ) == halts

    def test_each_vehicle_is_paired_with_its_own_stop_events(
        self, lake: duckdb.DuckDBPyConnection, stop_events: StopEvents
    ) -> None:
        stop_events.add("ARS", AT_MS - 30_000)
        # The same number under another operator is another vehicle.
        stop_events.add("DEP", AT_MS - 20_000, vehicle=("0055", "01216"))
        stop_events.add("ARS", AT_MS - 10_000, vehicle=("0022", "02"))

        halts = Halts(
            running=(running(AT_MS - 30_000), running(AT_MS - 10_000, vehicle=("0022", "02")))
        )
        assert fetch_halt_rows(lake, READ) == halts

    @pytest.mark.parametrize(
        ("arrival_ingest_ms", "halts"),
        [
            (AT_MS - 3_600_000, Halts(ended=(ended(AT_MS - 3_600_000, AT_MS - 10_000),))),
            (AT_MS - 3_600_001, Halts()),
        ],
    )
    def test_an_arrival_ingested_before_the_look_back_is_not_read(
        self,
        lake: duckdb.DuckDBPyConnection,
        stop_events: StopEvents,
        arrival_ingest_ms: int,
        halts: Halts,
    ) -> None:
        stop_events.add("ARS", arrival_ingest_ms)
        stop_events.add("DEP", AT_MS - 10_000)

        assert fetch_halt_rows(lake, READ) == halts

    @pytest.mark.parametrize(
        ("departure_ingest_ms", "halts"),
        [
            (AT_MS + 60_000, Halts(ended=(ended(AT_MS - 20_000, AT_MS - 10_000),))),
            (AT_MS + 60_001, Halts(running=(running(AT_MS - 20_000),))),
        ],
    )
    def test_a_departure_ingested_after_the_look_ahead_is_not_read(
        self,
        lake: duckdb.DuckDBPyConnection,
        stop_events: StopEvents,
        departure_ingest_ms: int,
        halts: Halts,
    ) -> None:
        stop_events.add("ARS", AT_MS - 20_000)
        stop_events.add("DEP", AT_MS - 10_000, ingest_ms=departure_ingest_ms)

        assert fetch_halt_rows(lake, READ) == halts


def ingest_times_read(lake: duckdb.DuckDBPyConnection) -> list[int]:
    """The Ingest times of the positions read for the window 9,760,000 to 10,060,000."""
    return [row[4] for row in fetch_position_rows(lake, 9_760_000, 10_060_000)]


class TestFetchPositionRows:
    @pytest.mark.parametrize(
        ("ingest_ms", "read"),
        [
            (9_760_000, [9_760_000]),
            (9_759_999, []),
            (10_060_000, [10_060_000]),
            (10_060_001, []),
        ],
        ids=["at the start", "before it", "at the end", "after it"],
    )
    def test_a_position_is_read_when_its_ingest_time_lies_in_the_window(
        self, lake: duckdb.DuckDBPyConnection, ingest_ms: int, read: list[int]
    ) -> None:
        add_position(lake, ingest_ms, appended_ms=10_100_000)

        assert ingest_times_read(lake) == read

    @pytest.mark.parametrize(
        ("appended_ms", "read"),
        [(9_750_000, [9_760_000]), (9_749_999, [])],
        ids=["10 s before the window", "earlier"],
    )
    def test_a_position_is_read_from_10_s_of_append_time_before_the_window(
        self, lake: duckdb.DuckDBPyConnection, appended_ms: int, read: list[int]
    ) -> None:
        add_position(lake, 9_760_000, appended_ms=appended_ms)

        assert ingest_times_read(lake) == read

    def test_a_position_comes_with_its_times_in_milliseconds_and_in_the_row_s_order(
        self, lake: duckdb.DuckDBPyConnection
    ) -> None:
        add_position(lake, 10_000_000, appended_ms=10_010_000, mode="tram", event_ms=9_998_000)

        rows = list(fetch_position_rows(lake, 9_760_000, 10_060_000))

        assert rows == [("0022", "01216", "tram", 9_998_000, 10_000_000, 60.17, 24.94)]

    def test_a_column_with_no_value_comes_as_none(self, lake: duckdb.DuckDBPyConnection) -> None:
        add_position(
            lake, 10_000_000, appended_ms=10_010_000, event_ms=None, latitude=None, longitude=None
        )

        rows = list(fetch_position_rows(lake, 9_760_000, 10_060_000))

        assert rows == [("0022", "01216", "bus", None, 10_000_000, None, None)]

    @pytest.mark.parametrize(
        "other",
        [("0055", "01216"), ("0022", "02")],
        ids=["the same number under another operator", "another number"],
    )
    def test_one_vehicle_s_positions_come_together(
        self, lake: duckdb.DuckDBPyConnection, other: tuple[str, str]
    ) -> None:
        add_position(lake, 10_000_000, appended_ms=10_010_000)
        add_position(lake, 10_001_000, appended_ms=10_020_000, vehicle=other)
        add_position(lake, 10_002_000, appended_ms=10_030_000)

        assert ingest_times_read(lake) == [10_000_000, 10_002_000, 10_001_000]

    def test_positions_come_in_the_order_they_were_appended_whatever_their_offsets(
        self, lake: duckdb.DuckDBPyConnection
    ) -> None:
        # A topic created again starts its offsets over.
        add_position(lake, 10_001_000, appended_ms=10_020_000, offset=1)
        add_position(lake, 10_000_000, appended_ms=10_010_000, offset=100)

        assert ingest_times_read(lake) == [10_000_000, 10_001_000]

    def test_positions_appended_together_come_in_the_order_of_their_offsets(
        self, lake: duckdb.DuckDBPyConnection
    ) -> None:
        add_position(lake, 10_001_000, appended_ms=10_010_000, offset=2)
        add_position(lake, 10_000_000, appended_ms=10_010_000, offset=1)

        assert ingest_times_read(lake) == [10_000_000, 10_001_000]


class TestFetchIngestBuckets:
    def test_rows_are_counted_in_buckets_of_10_s_with_their_first_and_last_ingest_time(
        self, lake: duckdb.DuckDBPyConnection
    ) -> None:
        add_position(lake, 10_009_999, appended_ms=10_020_000)
        add_position(lake, 10_000_001, appended_ms=10_030_000)
        add_position(lake, 10_010_000, appended_ms=10_025_000)

        scan = fetch_ingest_buckets(lake, None)

        assert sorted(scan.buckets) == [
            IngestBucket(10_000_000, 10_000_001, 10_009_999),
            IngestBucket(10_010_000, 10_010_000, 10_010_000),
        ]
        assert scan.appended_to_ms == 10_030_000

    def test_a_later_scan_reads_from_10_s_before_the_append_time_it_is_given(
        self, lake: duckdb.DuckDBPyConnection
    ) -> None:
        add_position(lake, 10_000_000, appended_ms=10_089_999)
        add_position(lake, 10_050_000, appended_ms=10_090_000)

        scan = fetch_ingest_buckets(lake, 10_100_000)

        assert scan == IngestScan((IngestBucket(10_050_000, 10_050_000, 10_050_000),), 10_090_000)

    def test_a_row_with_no_ingest_time_is_in_no_bucket(
        self, lake: duckdb.DuckDBPyConnection
    ) -> None:
        # A record that was no readable frame has its columns null.
        add_position(lake, None, appended_ms=10_030_000)
        add_position(lake, 10_000_000, appended_ms=10_020_000)

        scan = fetch_ingest_buckets(lake, None)

        assert scan == IngestScan((IngestBucket(10_000_000, 10_000_000, 10_000_000),), 10_020_000)

    def test_a_scan_that_finds_no_row_has_no_bucket_and_no_append_time(
        self, lake: duckdb.DuckDBPyConnection
    ) -> None:
        scan = fetch_ingest_buckets(lake, None)

        assert scan == IngestScan((), None)
