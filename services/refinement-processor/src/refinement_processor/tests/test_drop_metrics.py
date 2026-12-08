"""DropMetrics: the observed counts of a micro-batch added to the counter, and the health events.

The events are plain stand-ins carrying only what the listener reads; the running query is held
by the integration cases.
"""

import json
from datetime import UTC, datetime
from types import SimpleNamespace
from typing import cast

import pytest
from prometheus_client import CollectorRegistry
from pyspark.sql import Row
from pyspark.sql.streaming.listener import (
    QueryIdleEvent,
    QueryProgressEvent,
    QueryStartedEvent,
    QueryTerminatedEvent,
)

from refinement_processor.adapters.outbound.drop_metrics import DropMetrics
from refinement_processor.health import HealthState

REASONS = ["too_old", "duplicate", "not_newer", "same_position", "impossible_jump", "undecodable"]


def progress(**observed: dict[str, int]) -> QueryProgressEvent:
    metrics = {name: Row(**counts) for name, counts in observed.items()}
    return cast(
        QueryProgressEvent, SimpleNamespace(progress=SimpleNamespace(observedMetrics=metrics))
    )


@pytest.fixture
def registry() -> CollectorRegistry:
    return CollectorRegistry()


@pytest.fixture
def health() -> HealthState:
    return HealthState(lambda: datetime(2026, 12, 6, 12, 0, 0, tzinfo=UTC))


@pytest.fixture
def metrics(registry: CollectorRegistry, health: HealthState) -> DropMetrics:
    return DropMetrics(registry, health)


def count_of(registry: CollectorRegistry, reason: str) -> float | None:
    return registry.get_sample_value("position_reports_dropped_total", {"reason": reason})


def test_every_reason_is_exported_at_zero_before_any_batch(
    registry: CollectorRegistry, metrics: DropMetrics
) -> None:
    assert [count_of(registry, reason) for reason in REASONS] == [0.0] * 6


def test_the_observed_counts_of_both_observations_are_added_per_reason(
    registry: CollectorRegistry, metrics: DropMetrics
) -> None:
    metrics.onQueryProgress(
        progress(
            decoding={"undecodable": 3},
            rules={
                "too_old": 6,
                "duplicate": 1,
                "not_newer": 2,
                "same_position": 4,
                "impossible_jump": 5,
            },
        )
    )

    assert [count_of(registry, reason) for reason in REASONS] == [6.0, 1.0, 2.0, 4.0, 5.0, 3.0]


def test_counts_of_later_batches_are_added_to_the_earlier_ones(
    registry: CollectorRegistry, metrics: DropMetrics
) -> None:
    metrics.onQueryProgress(progress(rules={"duplicate": 2}))
    metrics.onQueryProgress(progress(rules={"duplicate": 3}))

    assert count_of(registry, "duplicate") == 5.0


def test_a_batch_that_observed_nothing_changes_no_count_and_is_progress(
    registry: CollectorRegistry, metrics: DropMetrics, health: HealthState
) -> None:
    metrics.onQueryProgress(progress())

    assert [count_of(registry, reason) for reason in REASONS] == [0.0] * 6
    assert health.is_ready()


def test_a_progress_event_makes_the_processor_ready(
    metrics: DropMetrics, health: HealthState
) -> None:
    assert not health.is_ready()

    metrics.onQueryProgress(progress(rules={"duplicate": 0}))

    assert health.is_ready()


def test_an_idle_event_makes_the_processor_ready(metrics: DropMetrics, health: HealthState) -> None:
    metrics.onQueryIdle(cast(QueryIdleEvent, SimpleNamespace()))

    assert health.is_ready()


def test_a_started_query_is_logged_with_its_id(
    metrics: DropMetrics, capsys: pytest.CaptureFixture[str]
) -> None:
    metrics.onQueryStarted(cast(QueryStartedEvent, SimpleNamespace(id="q-1")))

    assert json.loads(capsys.readouterr().out) == {"event": "query_started", "query_id": "q-1"}


def test_a_terminated_query_stops_health_and_is_logged_with_its_exception(
    metrics: DropMetrics, health: HealthState, capsys: pytest.CaptureFixture[str]
) -> None:
    metrics.onQueryProgress(progress())

    metrics.onQueryTerminated(
        cast(QueryTerminatedEvent, SimpleNamespace(id="q-1", exception="boom"))
    )

    assert not health.is_ready()
    assert not health.is_live()
    assert json.loads(capsys.readouterr().out) == {
        "event": "query_terminated",
        "query_id": "q-1",
        "exception": "boom",
    }
