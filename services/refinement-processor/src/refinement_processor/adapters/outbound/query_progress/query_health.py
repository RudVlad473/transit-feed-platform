"""The process's health, fed by what the live query reports about itself.

Spark tells a listener of every query. The health is the live query's alone: an archive query
that reports progress is no sign the live one does, and one that ends does not stop the process.
The live query's observed rows are passed to the function the listener is given. Every query's
progress is then handed to each of the functions that record it, in their order.
"""

from collections.abc import Callable, Mapping, Sequence
from uuid import UUID

from pyspark.sql import Row
from pyspark.sql.streaming.listener import (
    QueryIdleEvent,
    QueryProgressEvent,
    QueryStartedEvent,
    QueryTerminatedEvent,
    StreamingQueryListener,
    StreamingQueryProgress,
)

from refinement_processor.adapters.health import HealthState
from refinement_processor.log import LogEvent
from refinement_processor.settings import LIVE_QUERY_NAME
from service_observability.log_line import log_event


class QueryHealthListener(StreamingQueryListener):
    def __init__(
        self,
        health: HealthState,
        record_observed: Callable[[Mapping[str, Row]], None],
        progress_recorders: Sequence[Callable[[StreamingQueryProgress], None]],
    ) -> None:
        self._health = health
        self._record_observed = record_observed
        self._progress_recorders = progress_recorders
        # Idle and terminated events carry no name: the id is taken at the start, which comes first.
        self._live_query_id: UUID | None = None

    def onQueryStarted(self, event: QueryStartedEvent) -> None:  # noqa: N802  # the name pyspark fixes
        if event.name == LIVE_QUERY_NAME:
            self._live_query_id = event.id
        log_event(LogEvent.QUERY_STARTED, query_id=str(event.id), name=str(event.name))

    def onQueryProgress(self, event: QueryProgressEvent) -> None:  # noqa: N802  # the name pyspark fixes
        if event.progress.id == self._live_query_id:
            self._record_observed(event.progress.observedMetrics)
            self._health.progressed()
        # Last: a progress a recorder cannot read must not keep the health from being updated.
        for record_progress in self._progress_recorders:
            record_progress(event.progress)

    def onQueryIdle(self, event: QueryIdleEvent) -> None:  # noqa: N802  # the name pyspark fixes
        if event.id == self._live_query_id:
            self._health.idled()

    def onQueryTerminated(self, event: QueryTerminatedEvent) -> None:  # noqa: N802  # the name pyspark fixes
        if event.id != self._live_query_id:
            return
        self._health.query_stopped()
        log_event(LogEvent.QUERY_TERMINATED, query_id=str(event.id), exception=str(event.exception))
