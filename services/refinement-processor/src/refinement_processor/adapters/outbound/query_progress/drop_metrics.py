"""The drop counters, added up from what each micro-batch observed.

Observation names are not read: any observed field named like a DropReasonEnum value is counted.
A replayed batch is counted again.
"""

from collections.abc import Mapping

from prometheus_client import CollectorRegistry, Counter
from pyspark.sql import Row

from refinement_processor.domain.cleaning_rules import DropReasonEnum


class DropMetrics:
    def __init__(self, registry: CollectorRegistry) -> None:
        # The client library exports this as position_reports_dropped_total.
        self._drops = Counter(
            "position_reports_dropped",
            "Position reports left off the Clean event log, by reason.",
            ["reason"],
            registry=registry,
        )
        for reason in DropReasonEnum:
            self._drops.labels(reason.value)

    def record(self, observed: Mapping[str, Row]) -> None:
        """Add one micro-batch's observed rows, keyed by observation name."""
        for row in observed.values():
            for name, count in row.asDict().items():
                if name in DropReasonEnum:
                    self._drops.labels(name).inc(int(count))
