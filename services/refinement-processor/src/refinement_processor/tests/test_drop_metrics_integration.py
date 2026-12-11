"""The running image's health endpoints and drop counters, against a real Kafka and registry.

This module's processor is its own (fixtures are per module), so its counters start at zero and the
counts asserted here are the whole of what it dropped. The cases of test_cleaning_integration.py
run on another container.
"""

import time
from datetime import timedelta
from typing import NamedTuple

import pytest
from prometheus_client.parser import text_string_to_metric_families
from testcontainers.core.container import DockerContainer

from refinement_processor.tests.conftest import (
    T0,
    HttpAnswer,
    Platform,
    get_from_processor,
    key_of,
    raw_report,
    wait_until_ready,
)
from refinement_processor.tests.drop_reason_labels import DROP_REASON_LABELS

# Over the default limit: starting the containers and the processor took 60 s of setup (2026-12-07),
# and a slow host has taken far longer.
pytestmark = [pytest.mark.integration, pytest.mark.enable_socket, pytest.mark.timeout(600)]

PROMETHEUS_CONTENT_TYPE = "text/plain; version=1.0.0; charset=utf-8"
COUNTS_TIMEOUT_SECONDS = 30


class QuietStart(NamedTuple):
    ready: HttpAnswer
    live: HttpAnswer
    metrics: HttpAnswer


@pytest.fixture(scope="module")
def before_any_report(processor: DockerContainer) -> QuietStart:
    """What the processor answers once it is ready and nothing has been published to it.

    A case that publishes (through `platform`) lists this fixture first, so it is read before any
    report.
    """
    wait_until_ready(processor)
    return QuietStart(
        ready=get_from_processor(processor, "/healthz/ready"),
        live=get_from_processor(processor, "/healthz/live"),
        metrics=get_from_processor(processor, "/metrics"),
    )


def drop_counts(metrics: HttpAnswer) -> dict[str, float]:
    return {
        sample.labels["reason"]: sample.value
        for family in text_string_to_metric_families(metrics.body)
        for sample in family.samples
        if sample.name == "position_reports_dropped_total"
    }


def test_a_processor_that_has_seen_no_report_is_ready_live_and_counts_zero(
    before_any_report: QuietStart,
) -> None:
    counts = drop_counts(before_any_report.metrics)

    assert before_any_report.ready.status == 200
    assert before_any_report.live.status == 200
    assert before_any_report.metrics.status == 200
    assert before_any_report.metrics.content_type == PROMETHEUS_CONTENT_TYPE
    assert counts == dict.fromkeys(DROP_REASON_LABELS, 0.0)


@pytest.mark.usefixtures("before_any_report")
def test_one_report_dropped_for_each_reason_is_counted_once_under_that_reason(
    platform: Platform, processor: DockerContainer
) -> None:
    vehicle = "03001"
    first = platform.frame(raw_report(vehicle, 10, latitude=60.1700))

    platform.send(key_of(vehicle), first)
    platform.send(key_of(vehicle), first)  # duplicate: the Event time of the last kept report
    platform.publish(vehicle, raw_report(vehicle, 5, latitude=60.1701))  # not_newer
    platform.publish(vehicle, raw_report(vehicle, 12, latitude=60.1700))  # same_position
    platform.publish(vehicle, raw_report(vehicle, 13, latitude=60.1791))  # impossible_jump
    platform.send(key_of(vehicle), b"\x07these bytes are no frame at all")  # undecodable
    # too_old: Ingest time 181 s after Event time
    platform.publish(vehicle, raw_report(vehicle, 14, latitude=60.1701, ingest_seconds=195))
    platform.publish(vehicle, raw_report(vehicle, 30, latitude=60.1701))
    platform.recorded(vehicle, T0 + timedelta(seconds=30))

    deadline = time.monotonic() + COUNTS_TIMEOUT_SECONDS
    counts = drop_counts(get_from_processor(processor, "/metrics"))
    while (
        not all(counts[reason] > 0 for reason in DROP_REASON_LABELS) and time.monotonic() < deadline
    ):
        time.sleep(0.5)
        counts = drop_counts(get_from_processor(processor, "/metrics"))

    assert counts == dict.fromkeys(DROP_REASON_LABELS, 1.0)
