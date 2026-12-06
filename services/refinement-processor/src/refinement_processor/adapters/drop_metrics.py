"""Drop counters and health events from the query's progress.

The use case observes how many reports it dropped, per reason, in each micro-batch
(`DataFrame.observe`); Spark hands those counts to the listener in the batch's progress event.
Every field of an observed row that is named like a DropReason is added to that reason's counter,
so this module does not know the observation names. A replayed batch is counted again.
"""

from prometheus_client import CollectorRegistry, Counter
from pyspark.sql.streaming.listener import (
    QueryIdleEvent,
    QueryProgressEvent,
    QueryStartedEvent,
    QueryTerminatedEvent,
    StreamingQueryListener,
)

from refinement_processor.domain.drop_reason import DropReason
from refinement_processor.health import HealthState
from refinement_processor.log import LogEvent, log_event


class DropMetrics(StreamingQueryListener):
    def __init__(self, registry: CollectorRegistry, health: HealthState) -> None:
        self._health = health
        # The client library exports this as position_reports_dropped_total.
        self._drops = Counter(
            "position_reports_dropped",
            "Position reports left off the Clean event log, by reason.",
            ["reason"],
            registry=registry,
        )
        for reason in DropReason:
            self._drops.labels(reason.value)

    def onQueryStarted(self, event: QueryStartedEvent) -> None:  # noqa: N802  # the name pyspark fixes
        log_event(LogEvent.QUERY_STARTED, query_id=str(event.id))

    def onQueryProgress(self, event: QueryProgressEvent) -> None:  # noqa: N802  # the name pyspark fixes
        for observed in event.progress.observedMetrics.values():
            for name, count in observed.asDict().items():
                if name in DropReason:
                    self._drops.labels(name).inc(int(count))
        self._health.progressed()

    def onQueryIdle(self, event: QueryIdleEvent) -> None:  # noqa: N802  # the name pyspark fixes
        self._health.idled()

    def onQueryTerminated(self, event: QueryTerminatedEvent) -> None:  # noqa: N802  # the name pyspark fixes
        self._health.query_stopped()
        log_event(LogEvent.QUERY_TERMINATED, query_id=str(event.id), exception=str(event.exception))
