"""OffsetsBehindMetric: how far behind Kafka's end each query was at its latest batch.

The progress is built by pyspark's own classes from JSON; the running query is held by the
integration cases.
"""

import pytest
from prometheus_client import CollectorRegistry
from pyspark.sql.streaming.listener import QueryProgressEvent, StreamingQueryProgress

from refinement_processor.adapters.outbound.query_progress.offsets_behind import (
    OffsetsBehindMetric,
)
from refinement_processor.adapters.outbound.query_progress.tests.progress_json import (
    progress_json,
    source_json,
)


def batch(behind: str | None, *, name: str = "live-cleaning") -> StreamingQueryProgress:
    """A batch of one source, which reports no figure when `behind` is None."""
    # The min and the average differ from the max, so reading either of them shows.
    metrics = (
        {}
        if behind is None
        else {
            "maxOffsetsBehindLatest": behind,
            "minOffsetsBehindLatest": "1",
            "avgOffsetsBehindLatest": "2.0",
        }
    )
    source = source_json(start=None, end="{}", rows=0, metrics=metrics)
    return QueryProgressEvent.fromJson(progress_json(name=name, sources=[source])).progress


@pytest.fixture
def registry() -> CollectorRegistry:
    return CollectorRegistry()


@pytest.fixture
def metric(registry: CollectorRegistry) -> OffsetsBehindMetric:
    return OffsetsBehindMetric(registry)


def reading_of(registry: CollectorRegistry, query: str) -> float | None:
    return registry.get_sample_value("query_offsets_behind_latest", {"query": query})


class TestOffsetsBehindMetricBatchWithAFigure:
    def test_each_querys_figure_is_exported_under_its_name(
        self, registry: CollectorRegistry, metric: OffsetsBehindMetric
    ) -> None:
        metric.record(batch("15000"))
        metric.record(batch("120", name="archive-positions"))

        assert reading_of(registry, "live-cleaning") == 15000.0
        assert reading_of(registry, "archive-positions") == 120.0

    def test_a_later_batch_of_zero_replaces_the_earlier_figure(
        self, registry: CollectorRegistry, metric: OffsetsBehindMetric
    ) -> None:
        metric.record(batch("15000"))

        metric.record(batch("0"))

        assert reading_of(registry, "live-cleaning") == 0.0


class TestOffsetsBehindMetricBatchWithoutAFigure:
    def test_the_last_reading_stays(
        self, registry: CollectorRegistry, metric: OffsetsBehindMetric
    ) -> None:
        metric.record(batch("15000"))

        metric.record(batch(None))

        assert reading_of(registry, "live-cleaning") == 15000.0

    def test_a_query_that_never_reported_one_has_no_series(
        self, registry: CollectorRegistry, metric: OffsetsBehindMetric
    ) -> None:
        metric.record(batch(None))

        assert reading_of(registry, "live-cleaning") is None
