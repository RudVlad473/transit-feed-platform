"""IngestMetrics: the exposition lines Prometheus reads, from the first scrape on."""

import pytest
from prometheus_client import CollectorRegistry, generate_latest

from hfp_feed_ingest.adapters.outbound.ingest_metrics import IngestMetrics
from hfp_feed_ingest.domain.mode import IgnoredMode
from hfp_feed_ingest.domain.parse_failure import FailureReason


@pytest.fixture
def registry() -> CollectorRegistry:
    return CollectorRegistry()


@pytest.fixture
def metrics(registry: CollectorRegistry) -> IngestMetrics:
    return IngestMetrics(registry)


def exposed(registry: CollectorRegistry, name: str) -> list[str]:
    lines = generate_latest(registry).decode().splitlines()
    return sorted(line for line in lines if line.startswith(f"{name}{{"))


def test_every_rejected_reason_is_exported_at_zero_before_any_message(
    registry: CollectorRegistry, metrics: IngestMetrics
) -> None:
    assert exposed(registry, "rejected_total") == [
        'rejected_total{reason="delay_out_of_bounds"} 0.0',
        'rejected_total{reason="invalid_payload"} 0.0',
        'rejected_total{reason="invalid_topic"} 0.0',
        'rejected_total{reason="json_decode_error"} 0.0',
        'rejected_total{reason="missing_wrapper"} 0.0',
        'rejected_total{reason="payload_too_large"} 0.0',
    ]


def test_every_unwanted_event_type_is_exported_at_zero_before_any_message(
    registry: CollectorRegistry, metrics: IngestMetrics
) -> None:
    assert exposed(registry, "ignored_total") == [
        'ignored_total{event_type="BA"} 0.0',
        'ignored_total{event_type="BOUT"} 0.0',
        'ignored_total{event_type="DA"} 0.0',
        'ignored_total{event_type="DOC"} 0.0',
        'ignored_total{event_type="DOO"} 0.0',
        'ignored_total{event_type="DOUT"} 0.0',
        'ignored_total{event_type="DUE"} 0.0',
        'ignored_total{event_type="PAS"} 0.0',
        'ignored_total{event_type="PDE"} 0.0',
        'ignored_total{event_type="TLA"} 0.0',
        'ignored_total{event_type="TLR"} 0.0',
        'ignored_total{event_type="VJA"} 0.0',
        'ignored_total{event_type="VJOUT"} 0.0',
        'ignored_total{event_type="WAIT"} 0.0',
    ]


def test_each_rejection_is_counted_under_its_reason(
    registry: CollectorRegistry, metrics: IngestMetrics
) -> None:
    metrics.count_rejected(FailureReason.DELAY_OUT_OF_BOUNDS)
    metrics.count_rejected(FailureReason.DELAY_OUT_OF_BOUNDS)

    lines = exposed(registry, "rejected_total")
    assert 'rejected_total{reason="delay_out_of_bounds"} 2.0' in lines
    assert 'rejected_total{reason="invalid_payload"} 0.0' in lines


def test_an_ignored_message_is_counted_under_its_event_type(
    registry: CollectorRegistry, metrics: IngestMetrics
) -> None:
    metrics.count_ignored("VJA")

    lines = exposed(registry, "ignored_total")
    assert 'ignored_total{event_type="VJA"} 1.0' in lines
    assert 'ignored_total{event_type="VJOUT"} 0.0' in lines


def test_an_event_type_that_is_ignored_for_now_gets_a_series_when_it_arrives(
    registry: CollectorRegistry, metrics: IngestMetrics
) -> None:
    metrics.count_ignored("ARR")

    assert 'ignored_total{event_type="ARR"} 1.0' in exposed(registry, "ignored_total")


def test_an_unmapped_mode_is_counted_apart_from_the_event_types(
    registry: CollectorRegistry, metrics: IngestMetrics
) -> None:
    metrics.count_ignored(IgnoredMode.ROBOT)

    assert exposed(registry, "ignored_mode_total") == [
        'ignored_mode_total{mode="robot"} 1.0',
        'ignored_mode_total{mode="ubus"} 0.0',
    ]
    assert 'ignored_total{event_type="robot"} 1.0' not in exposed(registry, "ignored_total")
