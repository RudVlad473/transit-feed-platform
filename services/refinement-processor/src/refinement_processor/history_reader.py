"""The history reader: `python -m refinement_processor.history_reader`.

Answers past moments from the history tables with DuckDB and the live cleaning rules
(docs/adr/tech/0023-history-read-path.md). No Spark session is built. It needs the processor's
environment, the catalog and the store's keys included.
"""

import socket
from collections.abc import Callable
from functools import partial
from threading import Event

import uvicorn
from prometheus_client import CollectorRegistry

from refinement_processor.adapters.health import ReaderHealthState
from refinement_processor.adapters.inbound.history_api import create_history_api
from refinement_processor.adapters.outbound.iceberg.history_rows import (
    connect_lake,
    fetch_halt_rows,
    fetch_position_rows,
)
from refinement_processor.application.read_history_moment_service import read_history_moment
from refinement_processor.domain.recording_gaps import HistoryGaps
from refinement_processor.log import LogEvent
from refinement_processor.settings import Settings
from service_observability.health_server import health_response, serve_health
from service_observability.log_line import log_event


def keep_refreshing(refresh: Callable[[], None], stop: Event, *, seconds: float) -> None:
    pass


def main() -> None:
    settings = Settings()
    thresholds = settings.load_cleaning_thresholds()
    window = settings.load_moment_window()
    health = ReaderHealthState()

    # Before the attach, which waits for the store: the probes have to reach a server meanwhile.
    serve_health(partial(health_response, health), CollectorRegistry(), settings.health_port)

    lake = connect_lake(settings)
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
    health.lake_attached()
    log_event(LogEvent.HISTORY_READER_STARTED, port=str(settings.history_api_port))
    # One process, so one database; uvicorn's own lines are left to its warnings, and it handles
    # SIGTERM.
    api = create_history_api(
        read_moment, partial(HistoryGaps, None, None), concurrency=1, retry_after_seconds=5
    )
    config = uvicorn.Config(api, access_log=False, log_level="warning")
    uvicorn.Server(config).run(sockets=[listener])


if __name__ == "__main__":
    main()
