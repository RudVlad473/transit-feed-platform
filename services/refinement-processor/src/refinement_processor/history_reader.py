"""The history reader: `python -m refinement_processor.history_reader`.

Answers past moments and the gaps of the recording from the history tables with DuckDB, under the
live cleaning rules
(docs/adr/tech/0023-history-read-path.md). No Spark session is built. It needs the processor's
environment, the catalog and the store's keys included.
"""

import socket
from collections.abc import Callable
from functools import partial
from threading import Event, Thread
from time import monotonic, sleep, time_ns
from typing import Protocol

import uvicorn
from duckdb import DuckDBPyConnection
from prometheus_client import CollectorRegistry

from refinement_processor.adapters.health import ReaderHealthState
from refinement_processor.adapters.inbound.history_api import create_history_api
from refinement_processor.adapters.outbound.iceberg.history_rows import (
    connect_lake,
    fetch_halt_rows,
    fetch_ingest_buckets,
    fetch_position_rows,
)
from refinement_processor.application.read_history_gaps_service import (
    IngestBucketsState,
    read_history_gaps,
    refresh_ingest_buckets,
)
from refinement_processor.application.read_history_moment_service import read_history_moment
from refinement_processor.domain.cleaning_rules import MILLISECONDS_PER_SECOND
from refinement_processor.domain.recording_gaps import HistoryGaps
from refinement_processor.log import LogEvent
from refinement_processor.settings import Settings
from service_observability.health_server import health_response, serve_health
from service_observability.log_line import log_event


def now_ms() -> int:
    return time_ns() // 1_000_000


def scan_lake(state: IngestBucketsState, kept_days: int, lake: DuckDBPyConnection) -> None:
    """Merge the rows appended to `lake` since the last scan into `state`."""
    refresh_ingest_buckets(
        state,
        fetch_ingest_buckets=partial(fetch_ingest_buckets, lake),
        now_ms=now_ms(),
        kept_days=kept_days,
    )


def read_current_gaps(state: IngestBucketsState, gap_ms: int, kept_days: int) -> HistoryGaps:
    return read_history_gaps(state, now_ms=now_ms(), gap_ms=gap_ms, kept_days=kept_days)


class Closable(Protocol):
    def close(self) -> None: ...


def attach_and_scan[Lake: Closable](
    attach: Callable[[], Lake], scan: Callable[[Lake], None], *, seconds: float
) -> Lake:
    """A lake whose first scan succeeded; attached anew `seconds` after each attach or scan that
    failed.

    An attach made before the processor made the history's schema never sees it. A ValueError from
    `attach` is a setting that is missing or malformed, which no waiting mends, so it is raised.
    """
    while True:
        lake = None
        try:
            lake = attach()
            scan(lake)
        except Exception as error:  # the history is not there yet, or no answer
            if lake is None and isinstance(error, ValueError):
                raise
            log_event(LogEvent.HISTORY_REFRESH_FAILED, error=str(error))
            if lake is not None:
                lake.close()
            sleep(seconds)
        else:
            return lake


def keep_refreshing(refresh: Callable[[], None], stop: Event, *, seconds: float) -> None:
    """Refresh every `seconds` until `stop` is set; a refresh that fails is logged and tried
    again."""
    while not stop.wait(seconds):
        try:
            refresh()
        except Exception as error:  # noqa: BLE001  # a failed refresh never ends the reader
            log_event(LogEvent.HISTORY_REFRESH_FAILED, error=str(error))


def main() -> None:
    settings = Settings()
    thresholds = settings.load_cleaning_thresholds()
    window = settings.load_moment_window()
    gap_ms = settings.load_history_gap_seconds() * MILLISECONDS_PER_SECOND
    kept_days = settings.load_history_days()
    health = ReaderHealthState()

    # Before the attach, which waits for the store: the probes have to reach a server meanwhile.
    serve_health(partial(health_response, health), CollectorRegistry(), settings.health_port)

    buckets = IngestBucketsState()
    scan = partial(scan_lake, buckets, kept_days)
    # The first scan reads the whole history, tens of seconds on a full lake (C-046 rule 10).
    started = monotonic()
    lake = attach_and_scan(
        partial(connect_lake, settings), scan, seconds=settings.history_refresh_seconds
    )
    log_event(
        LogEvent.HISTORY_SCANNED,
        buckets=str(len(buckets.buckets())),
        seconds=f"{monotonic() - started:.1f}",
    )
    Thread(
        target=keep_refreshing,
        args=(partial(scan, lake), Event()),
        kwargs={"seconds": settings.history_refresh_seconds},
        daemon=True,
    ).start()
    read_moment = partial(
        read_history_moment,
        thresholds=thresholds,
        window=window,
        fetch_position_rows=partial(fetch_position_rows, lake),
        fetch_halt_rows=partial(fetch_halt_rows, lake),
    )
    # Listening before the reader says it is ready, so a request sent the moment it does is queued
    # and not refused. Every interface, as a container needs.
    listener = socket.create_server(
        ("0.0.0.0", settings.history_api_port)  # noqa: S104  # the pod's NetworkPolicy bounds it
    )
    health.history_scanned()
    log_event(LogEvent.HISTORY_READER_STARTED, port=str(settings.history_api_port))
    api = create_history_api(
        read_moment,
        partial(read_current_gaps, buckets, gap_ms, kept_days),
        concurrency=settings.history_concurrency,
        retry_after_seconds=settings.history_retry_after_seconds,
    )
    # One process, so one database; uvicorn's own lines are left to its warnings, and it handles
    # SIGTERM.
    config = uvicorn.Config(api, access_log=False, log_level="warning")
    uvicorn.Server(config).run(sockets=[listener])


if __name__ == "__main__":
    main()
