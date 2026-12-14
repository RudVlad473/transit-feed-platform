"""The process's health, fed by what the live query reports about itself.

This is the one listener registered with Spark, so it is told of every query. The health is the
live query's alone: an archive query that reports progress is no sign the live one does, and one
that ends does not stop the process. The live query's observed rows are passed to the function
the listener is given.
"""

from collections.abc import Callable, Mapping
from uuid import UUID

from pyspark.sql import Row
from pyspark.sql.streaming.listener import (
    QueryIdleEvent,
    QueryProgressEvent,
    QueryStartedEvent,
    QueryTerminatedEvent,
    StreamingQueryListener,
)

from refinement_processor.health import HealthState
from refinement_processor.log import LogEvent, log_event
from refinement_processor.settings import LIVE_QUERY_NAME


class QueryHealthListener(StreamingQueryListener):
    def __init__(
        self, health: HealthState, record_observed: Callable[[Mapping[str, Row]], None]
    ) -> None:
        self._health = health
        self._record_observed = record_observed
        # Spark tells of a query's start before any other event of it, and only then by name.
        self._live_query_id: UUID | None = None

    def onQueryStarted(self, event: QueryStartedEvent) -> None:  # noqa: N802  # the name pyspark fixes
        if event.name == LIVE_QUERY_NAME:
            self._live_query_id = event.id
        log_event(LogEvent.QUERY_STARTED, query_id=str(event.id), name=str(event.name))

    def onQueryProgress(self, event: QueryProgressEvent) -> None:  # noqa: N802  # the name pyspark fixes
        if event.progress.id != self._live_query_id:
            return
        self._record_observed(event.progress.observedMetrics)
        self._health.progressed()

    def onQueryIdle(self, event: QueryIdleEvent) -> None:  # noqa: N802  # the name pyspark fixes
        if event.id == self._live_query_id:
            self._health.idled()

    def onQueryTerminated(self, event: QueryTerminatedEvent) -> None:  # noqa: N802  # the name pyspark fixes
        if event.id != self._live_query_id:
            return
        self._health.query_stopped()
        log_event(LogEvent.QUERY_TERMINATED, query_id=str(event.id), exception=str(event.exception))
