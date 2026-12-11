"""QueryHealthListener: what Spark's four listener events do to the health state, the log and the
drop counters.

The events are built by pyspark's own classes from JSON; the running query is held by the
integration cases.
"""

import json
from collections.abc import Mapping
from datetime import UTC, datetime

import pytest
from prometheus_client import CollectorRegistry
from pyspark.sql.streaming.listener import (
    QueryIdleEvent,
    QueryProgressEvent,
    QueryStartedEvent,
    QueryTerminatedEvent,
)

from refinement_processor.adapters.outbound.drop_metrics import DropMetrics
from refinement_processor.adapters.outbound.query_health import QueryHealthListener
from refinement_processor.adapters.outbound.tests.progress_json import progress_json
from refinement_processor.domain.drop_reason import DropReason
from refinement_processor.health import HealthState

QUERY_IDS = {
    "id": "6f0c1a2e-1b7d-4d3a-9c55-0e6f2b8a4d11",
    "runId": "0d9e7c54-33a1-4f0b-8f62-5a1c9b7e2d40",
}


def progress(**observed: Mapping[str, int]) -> QueryProgressEvent:
    return QueryProgressEvent.fromJson(progress_json(**observed))


@pytest.fixture
def registry() -> CollectorRegistry:
    return CollectorRegistry()


@pytest.fixture
def health() -> HealthState:
    return HealthState(lambda: datetime(2026, 12, 6, 12, 0, 0, tzinfo=UTC))


@pytest.fixture
def listener(registry: CollectorRegistry, health: HealthState) -> QueryHealthListener:
    return QueryHealthListener(health, DropMetrics(registry).record)


def test_a_progress_event_hands_its_observed_rows_to_the_drop_counters(
    registry: CollectorRegistry, listener: QueryHealthListener
) -> None:
    listener.onQueryProgress(progress(rules={DropReason.DUPLICATE: 2}))

    counted = registry.get_sample_value("position_reports_dropped_total", {"reason": "duplicate"})
    assert counted == 2.0


def test_a_progress_event_makes_the_processor_ready(
    listener: QueryHealthListener, health: HealthState
) -> None:
    assert not health.is_ready()

    listener.onQueryProgress(progress(rules={DropReason.DUPLICATE: 0}))

    assert health.is_ready()


def test_a_batch_that_observed_nothing_is_progress(
    listener: QueryHealthListener, health: HealthState
) -> None:
    listener.onQueryProgress(progress())

    assert health.is_ready()


def test_an_idle_event_makes_the_processor_ready(
    listener: QueryHealthListener, health: HealthState
) -> None:
    listener.onQueryIdle(
        QueryIdleEvent.fromJson(QUERY_IDS | {"timestamp": "2026-12-06T12:00:00.000Z"})
    )

    assert health.is_ready()


def test_a_started_query_is_logged_with_its_id(
    listener: QueryHealthListener, capsys: pytest.CaptureFixture[str]
) -> None:
    listener.onQueryStarted(
        QueryStartedEvent.fromJson(
            QUERY_IDS | {"name": None, "timestamp": "2026-12-06T12:00:00.000Z"}
        )
    )

    assert json.loads(capsys.readouterr().out) == {
        "event": "query_started",
        "query_id": "6f0c1a2e-1b7d-4d3a-9c55-0e6f2b8a4d11",
    }


def test_a_terminated_query_stops_health_and_is_logged_with_its_exception(
    listener: QueryHealthListener, health: HealthState, capsys: pytest.CaptureFixture[str]
) -> None:
    listener.onQueryProgress(progress())

    listener.onQueryTerminated(
        QueryTerminatedEvent.fromJson(
            QUERY_IDS | {"exception": "boom", "errorClassOnException": None}
        )
    )

    assert not health.is_ready()
    assert not health.is_live()
    assert json.loads(capsys.readouterr().out) == {
        "event": "query_terminated",
        "query_id": "6f0c1a2e-1b7d-4d3a-9c55-0e6f2b8a4d11",
        "exception": "boom",
    }
