"""How far behind Kafka's end each streaming query is, as a batch of it was planned.

Spark fetches the topic's newest offsets when it plans a batch, and `maxOffsetsPerTrigger` may end
the batch before them. Its figure, `maxOffsetsBehindLatest`, is what that bound left waiting: the
largest difference, over the partitions, between those newest offsets and the batch's end. Records
that came after the batch was planned are not in it, so a query that keeps up reads 0. A batch
planned before a restart and run again after it reports no figure.
"""

from prometheus_client import CollectorRegistry, Gauge
from pyspark.sql.streaming.listener import StreamingQueryProgress

_MAX_OFFSETS_BEHIND = "maxOffsetsBehindLatest"


def read_offsets_behind(progress: StreamingQueryProgress) -> int | None:
    """The largest figure among the batch's sources that report one; None when none does."""
    reported = [
        int(source.metrics[_MAX_OFFSETS_BEHIND])
        for source in progress.sources
        if _MAX_OFFSETS_BEHIND in source.metrics
    ]
    return max(reported, default=None)


class OffsetsBehindMetrics:
    def __init__(self, registry: CollectorRegistry) -> None:
        # No series before a query's first reading: a 0 that nobody read would say "caught up"
        # about a query that never ran.
        self._offsets_behind = Gauge(
            "query_offsets_behind_latest",
            "Offsets a streaming query's batch left waiting in Kafka when it was planned.",
            ["query"],
            registry=registry,
        )

    def record(self, progress: StreamingQueryProgress) -> None:
        """Set the query's series to the batch's figure; a batch without one leaves it."""
        offsets_behind = read_offsets_behind(progress)
        if offsets_behind is not None:
            self._offsets_behind.labels(str(progress.name)).set(offsets_behind)
