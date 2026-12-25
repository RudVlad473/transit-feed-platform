"""halt_rows.sql, run unmodified by an in-process DuckDB over literal stop events."""

from collections.abc import Iterator
from datetime import UTC, datetime
from itertools import count
from pathlib import Path

import duckdb
import pytest

from refinement_processor.adapters.outbound.iceberg.history_rows import fetch_halt_rows
from refinement_processor.domain.past_moment import EndedHalt, HaltRead, Halts, RunningHalt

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
TABLE_SQL = Path(__file__).with_name("stop_events_table.sql")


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


def running(
    arrival_ms: int,
    *,
    vehicle: tuple[str, str] = ("0022", "01216"),
    latitude: float = 60.17,
) -> RunningHalt:
    return RunningHalt(*vehicle, "bus", arrival_ms, latitude, 24.94)


def ended(arrival_ms: int, departure_ms: int, *, mode: str = "bus") -> EndedHalt:
    return EndedHalt("0022", "01216", mode, arrival_ms, departure_ms, 60.17, 24.94)


@pytest.mark.parametrize(
    ("arrival_ms", "halts"),
    [(AT_MS, Halts(running=(running(AT_MS),))), (AT_MS + 1, Halts())],
)
def test_an_arrival_at_or_before_the_moment_is_a_running_halt(
    lake: duckdb.DuckDBPyConnection, stop_events: StopEvents, arrival_ms: int, halts: Halts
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
    lake: duckdb.DuckDBPyConnection, stop_events: StopEvents, departure_ms: int, halts: Halts
) -> None:
    stop_events.add("ARS", AT_MS - 200_000)
    # A departure carries no place that is used: the halt is where it arrived.
    stop_events.add("DEP", departure_ms, latitude=None, longitude=None)

    assert fetch_halt_rows(lake, READ) == halts


def test_an_ended_halt_has_the_mode_of_its_departure(
    lake: duckdb.DuckDBPyConnection, stop_events: StopEvents
) -> None:
    stop_events.add("ARS", AT_MS - 20_000)
    stop_events.add("DEP", AT_MS - 10_000, mode="tram")

    halts = Halts(ended=(ended(AT_MS - 20_000, AT_MS - 10_000, mode="tram"),))
    assert fetch_halt_rows(lake, READ) == halts


@pytest.mark.parametrize("departure_ms", [AT_MS - 20_000, AT_MS - 30_000])
def test_a_stop_event_no_newer_than_one_that_arrived_before_it_changes_nothing(
    lake: duckdb.DuckDBPyConnection, stop_events: StopEvents, departure_ms: int
) -> None:
    stop_events.add("ARS", AT_MS - 20_000)
    stop_events.add("DEP", departure_ms, ingest_ms=AT_MS - 10_000)

    assert fetch_halt_rows(lake, READ) == Halts(running=(running(AT_MS - 20_000),))


def test_stop_events_count_in_the_order_they_arrived_not_the_order_of_their_times(
    lake: duckdb.DuckDBPyConnection, stop_events: StopEvents
) -> None:
    stop_events.add("ARS", AT_MS - 30_000)
    stop_events.add("DEP", AT_MS - 10_000)
    stop_events.add("ARS", AT_MS - 20_000, ingest_ms=AT_MS - 5_000)

    halts = Halts(ended=(ended(AT_MS - 30_000, AT_MS - 10_000),))
    assert fetch_halt_rows(lake, READ) == halts


def test_a_row_appended_later_counts_as_later_whatever_its_offset(
    lake: duckdb.DuckDBPyConnection, stop_events: StopEvents
) -> None:
    # A topic created again starts its offsets over.
    stop_events.add("ARS", AT_MS - 30_000, offset=100)
    stop_events.add("DEP", AT_MS - 10_000, offset=1)

    halts = Halts(ended=(ended(AT_MS - 30_000, AT_MS - 10_000),))
    assert fetch_halt_rows(lake, READ) == halts


def test_rows_appended_together_count_in_the_order_of_their_offsets(
    lake: duckdb.DuckDBPyConnection, stop_events: StopEvents
) -> None:
    together = AT_MS - 1_000
    stop_events.add("DEP", AT_MS - 10_000, offset=2, appended_ms=together)
    stop_events.add("ARS", AT_MS - 30_000, offset=1, appended_ms=together)

    halts = Halts(ended=(ended(AT_MS - 30_000, AT_MS - 10_000),))
    assert fetch_halt_rows(lake, READ) == halts


def test_an_event_time_further_ahead_than_the_cap_counts_as_the_cap(
    lake: duckdb.DuckDBPyConnection, stop_events: StopEvents
) -> None:
    stop_events.add("ARS", AT_MS + 60_000, ingest_ms=AT_MS - 10_000)

    assert fetch_halt_rows(lake, READ) == Halts(running=(running(AT_MS - 5_000),))


@pytest.mark.parametrize(
    ("latitude", "longitude"), [(None, 24.94), (60.18, None), (float("nan"), 24.94)]
)
def test_an_arrival_with_no_place_is_skipped(
    lake: duckdb.DuckDBPyConnection,
    stop_events: StopEvents,
    latitude: float | None,
    longitude: float | None,
) -> None:
    stop_events.add("ARS", AT_MS - 20_000)
    stop_events.add("ARS", AT_MS - 10_000, latitude=latitude, longitude=longitude)

    assert fetch_halt_rows(lake, READ) == Halts(running=(running(AT_MS - 20_000),))


def test_an_event_with_no_event_time_is_skipped(
    lake: duckdb.DuckDBPyConnection, stop_events: StopEvents
) -> None:
    stop_events.add("ARS", AT_MS - 20_000)
    stop_events.add("DEP", None, ingest_ms=AT_MS - 10_000)

    assert fetch_halt_rows(lake, READ) == Halts(running=(running(AT_MS - 20_000),))


def test_entering_a_stops_radius_is_neither_an_arrival_nor_a_departure(
    lake: duckdb.DuckDBPyConnection, stop_events: StopEvents
) -> None:
    stop_events.add("ARS", AT_MS - 20_000)
    stop_events.add("ARR", AT_MS - 10_000)

    assert fetch_halt_rows(lake, READ) == Halts(running=(running(AT_MS - 20_000),))


def test_a_second_arrival_with_no_departure_moves_the_halt(
    lake: duckdb.DuckDBPyConnection, stop_events: StopEvents
) -> None:
    stop_events.add("ARS", AT_MS - 30_000)
    stop_events.add("ARS", AT_MS - 10_000, latitude=60.18)

    halts = Halts(running=(running(AT_MS - 10_000, latitude=60.18),))
    assert fetch_halt_rows(lake, READ) == halts


def test_each_vehicle_is_paired_with_its_own_stop_events(
    lake: duckdb.DuckDBPyConnection, stop_events: StopEvents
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
    lake: duckdb.DuckDBPyConnection,
    stop_events: StopEvents,
    departure_ingest_ms: int,
    halts: Halts,
) -> None:
    stop_events.add("ARS", AT_MS - 20_000)
    stop_events.add("DEP", AT_MS - 10_000, ingest_ms=departure_ingest_ms)

    assert fetch_halt_rows(lake, READ) == halts
