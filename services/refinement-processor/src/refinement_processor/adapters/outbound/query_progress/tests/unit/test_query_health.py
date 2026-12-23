"""QueryHealthListener: the health, the log and the drop counts, fed by Spark's listener events.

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

from refinement_processor.adapters.health import HealthState
from refinement_processor.adapters.outbound.query_progress.drop_metrics import DropMetrics
from refinement_processor.adapters.outbound.query_progress.progress_log import QueryProgressLog
from refinement_processor.adapters.outbound.query_progress.query_health import QueryHealthListener
from refinement_processor.adapters.outbound.query_progress.tests.progress_json import progress_json
from refinement_processor.domain.cleaning_rules import DropReasonEnum

LIVE_ID = "6f0c1a2e-1b7d-4d3a-9c55-0e6f2b8a4d11"
ARCHIVE_ID = "b3a1f0d2-7c44-4e9a-8a21-3f5d9c0e7b66"
RUN_ID = "0d9e7c54-33a1-4f0b-8f62-5a1c9b7e2d40"
TIMESTAMP = "2026-12-06T12:00:00.000Z"


def started(query_id: str, name: str) -> QueryStartedEvent:
    return QueryStartedEvent.fromJson(
        {"id": query_id, "runId": RUN_ID, "name": name, "timestamp": TIMESTAMP}
    )


def progress(
    query_id: str = LIVE_ID,
    name: str = "live-cleaning",
    timestamp: str = TIMESTAMP,
    **observed: Mapping[str, int],
) -> QueryProgressEvent:
    return QueryProgressEvent.fromJson(
        progress_json(id=query_id, name=name, timestamp=timestamp, observed=observed)
    )


def idle(query_id: str) -> QueryIdleEvent:
    return QueryIdleEvent.fromJson({"id": query_id, "runId": RUN_ID, "timestamp": TIMESTAMP})


def terminated(query_id: str) -> QueryTerminatedEvent:
    return QueryTerminatedEvent.fromJson(
        {"id": query_id, "runId": RUN_ID, "exception": "boom", "errorClassOnException": None}
    )


@pytest.fixture
def registry() -> CollectorRegistry:
    return CollectorRegistry()


@pytest.fixture
def health() -> HealthState:
    return HealthState(lambda: datetime(2026, 12, 6, 12, 0, 0, tzinfo=UTC))


@pytest.fixture
def listener(registry: CollectorRegistry, health: HealthState) -> QueryHealthListener:
    """A listener told that the live query and one archive query have started."""
    progress_log = QueryProgressLog(datetime(2026, 12, 6, 11, 0, tzinfo=UTC))
    listener = QueryHealthListener(health, DropMetrics(registry).record, [progress_log.record])
    listener.onQueryStarted(started(LIVE_ID, "live-cleaning"))
    listener.onQueryStarted(started(ARCHIVE_ID, "archive-positions"))
    return listener


class TestQueryHealthListenerLiveQuery:
    def test_a_progress_event_hands_its_observed_rows_to_the_drop_counters(
        self, registry: CollectorRegistry, listener: QueryHealthListener
    ) -> None:
        listener.onQueryProgress(progress(rules={DropReasonEnum.DUPLICATE: 2}))

        counted = registry.get_sample_value(
            "position_reports_dropped_total", {"reason": "duplicate"}
        )
        assert counted == 2.0

    @pytest.mark.parametrize(
        "batch",
        [progress(rules={DropReasonEnum.DUPLICATE: 0}), progress()],
        ids=["a batch with observed rows", "a batch that observed nothing"],
    )
    def test_a_progress_event_makes_the_processor_ready(
        self, listener: QueryHealthListener, health: HealthState, batch: QueryProgressEvent
    ) -> None:
        assert not health.is_ready()

        listener.onQueryProgress(batch)

        assert health.is_ready()

    def test_an_idle_event_makes_the_processor_ready(
        self, listener: QueryHealthListener, health: HealthState
    ) -> None:
        listener.onQueryIdle(idle(LIVE_ID))

        assert health.is_ready()

    def test_a_progress_the_log_cannot_read_leaves_the_processor_ready(
        self, listener: QueryHealthListener, health: HealthState
    ) -> None:
        with pytest.raises(ValueError, match="not a time"):
            listener.onQueryProgress(progress(timestamp="not a time"))

        assert health.is_ready()

    def test_a_query_that_ends_stops_health_and_is_logged_with_its_exception(
        self,
        listener: QueryHealthListener,
        health: HealthState,
        capsys: pytest.CaptureFixture[str],
    ) -> None:
        listener.onQueryProgress(progress())
        capsys.readouterr()

        listener.onQueryTerminated(terminated(LIVE_ID))

        assert not health.is_ready()
        assert not health.is_live()
        assert json.loads(capsys.readouterr().out) == {
            "event": "query_terminated",
            "query_id": "6f0c1a2e-1b7d-4d3a-9c55-0e6f2b8a4d11",
            "exception": "boom",
        }


class TestQueryHealthListenerArchiveQuery:
    def test_its_progress_is_no_sign_of_life_and_counts_no_drop(
        self, registry: CollectorRegistry, listener: QueryHealthListener, health: HealthState
    ) -> None:
        listener.onQueryProgress(
            progress(ARCHIVE_ID, "archive-positions", rules={DropReasonEnum.DUPLICATE: 2})
        )

        assert not health.is_ready()
        counted = registry.get_sample_value(
            "position_reports_dropped_total", {"reason": "duplicate"}
        )
        assert counted == 0.0

    def test_its_progress_reaches_the_progress_log(
        self, listener: QueryHealthListener, capsys: pytest.CaptureFixture[str]
    ) -> None:
        listener.onQueryProgress(progress(ARCHIVE_ID, "archive-positions"))
        capsys.readouterr()

        listener.onQueryProgress(
            progress(ARCHIVE_ID, "archive-positions", "2026-12-06T12:01:00.000Z")
        )

        line = json.loads(capsys.readouterr().out)
        assert (line["event"], line["query"]) == ("query_progress", "archive-positions")

    def test_its_idle_event_is_no_sign_of_life(
        self, listener: QueryHealthListener, health: HealthState
    ) -> None:
        listener.onQueryIdle(idle(ARCHIVE_ID))

        assert not health.is_ready()

    def test_its_end_leaves_the_processor_live_and_ready(
        self, listener: QueryHealthListener, health: HealthState
    ) -> None:
        listener.onQueryProgress(progress())

        listener.onQueryTerminated(terminated(ARCHIVE_ID))

        assert health.is_live()
        assert health.is_ready()

    def test_its_start_is_logged_with_its_id_and_name(
        self, listener: QueryHealthListener, capsys: pytest.CaptureFixture[str]
    ) -> None:
        capsys.readouterr()

        listener.onQueryStarted(started(ARCHIVE_ID, "archive-positions"))

        assert json.loads(capsys.readouterr().out) == {
            "event": "query_started",
            "query_id": "b3a1f0d2-7c44-4e9a-8a21-3f5d9c0e7b66",
            "name": "archive-positions",
        }
