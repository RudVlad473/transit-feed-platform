"""The process's health, fed by what the streaming query reports about itself.

This is the one listener registered with Spark, so each micro-batch's observed rows arrive here
too; they are passed to the function it is given.
"""

from collections.abc import Callable, Mapping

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


class QueryHealthListener(StreamingQueryListener):
    def __init__(
        self, health: HealthState, record_observed: Callable[[Mapping[str, Row]], None]
    ) -> None:
        self._health = health
        self._record_observed = record_observed

    def onQueryStarted(self, event: QueryStartedEvent) -> None:  # noqa: N802  # the name pyspark fixes
        log_event(LogEvent.QUERY_STARTED, query_id=str(event.id))

    def onQueryProgress(self, event: QueryProgressEvent) -> None:  # noqa: N802  # the name pyspark fixes
        self._record_observed(event.progress.observedMetrics)
        self._health.progressed()

    def onQueryIdle(self, event: QueryIdleEvent) -> None:  # noqa: N802  # the name pyspark fixes
        self._health.idled()

    def onQueryTerminated(self, event: QueryTerminatedEvent) -> None:  # noqa: N802  # the name pyspark fixes
        self._health.query_stopped()
        log_event(LogEvent.QUERY_TERMINATED, query_id=str(event.id), exception=str(event.exception))
