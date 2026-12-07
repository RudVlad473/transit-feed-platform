"""The counts of the messages that were not Accepted, exported to Prometheus.

Every label of a closed set is exported at 0 from the start, so a rate query sees the series
before the first message. An event type that is Ignored only for now gets its series on arrival.
"""

from prometheus_client import CollectorRegistry, Counter

from hfp_feed_ingest.domain.event_type import IgnoredEventType
from hfp_feed_ingest.domain.mode import IgnoredMode
from hfp_feed_ingest.domain.parse_failure import FailureReason


class IngestMetrics:
    def __init__(self, registry: CollectorRegistry) -> None:
        # The client library exports these as rejected_total and ignored_total.
        self._rejected = Counter(
            "rejected",
            "Messages Rejected and sent to hfp.dlq.v1, by reason",
            ["reason"],
            registry=registry,
        )
        self._ignored = Counter(
            "ignored",
            "Messages of an unwanted event type that arrived anyway, by type",
            ["event_type"],
            registry=registry,
        )
        self._ignored_mode = Counter(
            "ignored_mode",
            "Messages of a mode the platform does not map, by mode",
            ["mode"],
            registry=registry,
        )
        for mode in IgnoredMode:
            self._ignored_mode.labels(mode.value)
        for reason in FailureReason:
            self._rejected.labels(reason.value)
        for event_type in IgnoredEventType:
            self._ignored.labels(event_type.value)

    def count_rejected(self, reason: FailureReason) -> None:
        self._rejected.labels(reason.value).inc()

    def count_ignored(self, what: str) -> None:
        """An `IgnoredMode` is counted by mode; any other value is an event type."""
        if isinstance(what, IgnoredMode):
            self._ignored_mode.labels(what.value).inc()
        else:
            self._ignored.labels(what).inc()
