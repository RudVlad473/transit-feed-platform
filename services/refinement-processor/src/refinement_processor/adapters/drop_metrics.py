"""Drop counters and health events from the query's progress."""

from prometheus_client import CollectorRegistry
from pyspark.sql.streaming.listener import (
    QueryIdleEvent,
    QueryProgressEvent,
    QueryStartedEvent,
    QueryTerminatedEvent,
    StreamingQueryListener,
)

from refinement_processor.health import HealthState


class DropMetrics(StreamingQueryListener):
    def __init__(self, registry: CollectorRegistry, health: HealthState) -> None:
        self._health = health

    def onQueryStarted(self, event: QueryStartedEvent) -> None:  # noqa: N802  # the name pyspark fixes
        pass

    def onQueryProgress(self, event: QueryProgressEvent) -> None:  # noqa: N802  # the name pyspark fixes
        pass

    def onQueryIdle(self, event: QueryIdleEvent) -> None:  # noqa: N802  # the name pyspark fixes
        pass

    def onQueryTerminated(self, event: QueryTerminatedEvent) -> None:  # noqa: N802  # the name pyspark fixes
        pass
