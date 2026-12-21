"""DropMetrics: the observed counts of a micro-batch added to the counter, per reason.

The observed rows are the ones pyspark's own progress event builds from JSON; the running query is
held by the integration cases.
"""

from collections.abc import Mapping

import pytest
from prometheus_client import CollectorRegistry
from pyspark.sql import Row
from pyspark.sql.streaming.listener import QueryProgressEvent

from refinement_processor.adapters.outbound.query_progress.drop_metrics import DropMetrics
from refinement_processor.adapters.outbound.query_progress.tests.progress_json import progress_json
from refinement_processor.domain.cleaning_rules import DropReasonEnum
from refinement_processor.tests.drop_reason_labels import DROP_REASON_LABELS


def observed_rows(**observed: Mapping[str, int]) -> Mapping[str, Row]:
    return QueryProgressEvent.fromJson(progress_json(observed=observed)).progress.observedMetrics


@pytest.fixture
def registry() -> CollectorRegistry:
    return CollectorRegistry()


@pytest.fixture
def metrics(registry: CollectorRegistry) -> DropMetrics:
    return DropMetrics(registry)


def count_of(registry: CollectorRegistry, reason: str) -> float | None:
    return registry.get_sample_value("position_reports_dropped_total", {"reason": reason})


@pytest.mark.usefixtures("metrics")
def test_every_reason_is_exported_at_zero_before_any_batch(registry: CollectorRegistry) -> None:
    counts = [count_of(registry, reason) for reason in DROP_REASON_LABELS]

    assert counts == [0.0] * 6


def test_the_observed_counts_of_both_observations_are_added_per_reason(
    registry: CollectorRegistry, metrics: DropMetrics
) -> None:
    metrics.record(
        observed_rows(
            decoding={DropReasonEnum.UNDECODABLE: 3},
            rules={
                DropReasonEnum.TOO_OLD: 6,
                DropReasonEnum.DUPLICATE: 1,
                DropReasonEnum.NOT_NEWER: 2,
                DropReasonEnum.SAME_POSITION: 4,
                DropReasonEnum.IMPOSSIBLE_JUMP: 5,
            },
        )
    )

    assert [count_of(registry, reason) for reason in DROP_REASON_LABELS] == [
        6.0,
        1.0,
        2.0,
        4.0,
        5.0,
        3.0,
    ]


def test_counts_of_later_batches_are_added_to_the_earlier_ones(
    registry: CollectorRegistry, metrics: DropMetrics
) -> None:
    metrics.record(observed_rows(rules={DropReasonEnum.DUPLICATE: 2}))

    metrics.record(observed_rows(rules={DropReasonEnum.DUPLICATE: 3}))

    assert count_of(registry, "duplicate") == 5.0


def test_a_batch_that_observed_nothing_changes_no_count(
    registry: CollectorRegistry, metrics: DropMetrics
) -> None:
    metrics.record(observed_rows())

    assert [count_of(registry, reason) for reason in DROP_REASON_LABELS] == [0.0] * 6
